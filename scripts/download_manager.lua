-- Dedicated yt-dlp download manager for mpv + ModernZ OSC
-- Reads download_* options from script-opts/modernz.conf for seamless compatibility.
-- Architecture:
--   - Bounded persistent history: ~~cache/downloads/history.json (max 200 entries, atomic writes)
--   - Isolated ephemeral job state: ~~cache/downloads/jobs/<mpv_pid>_<seq>.* (zero cross-window collision)

local msg = require "mp.msg"
local opt = require "mp.options"
local utils = require "mp.utils"

local ffi_loaded, ffi = pcall(require, "ffi")
local win_sleep = nil
if ffi_loaded and (mp.get_property("platform") == "windows" or package.config:sub(1, 1) == "\\") then
    local ok = pcall(function()
        ffi.cdef[[
            void Sleep(unsigned long dwMilliseconds);
        ]]
    end)
    if ok and pcall(function() return ffi.C.Sleep end) then
        win_sleep = function(ms)
            ffi.C.Sleep(ms)
        end
    end
end

local user_opts = {
    download_button = true,
    download_path = "~/Downloads/MPV-Downloads",
    download_format = "auto",
    download_max_resolution = 1440,
    download_embed_thumbnail = false,
    download_embed_metadata = true,
    download_embed_chapters = true,
    download_concurrent_fragments = 4,
    download_extra_args = "",
}

opt.read_options(user_opts, "modernz", function() end)

local DOWNLOADS_DIR_REL = "downloads"
local JOBS_DIR_REL = "downloads/jobs"
local HISTORY_REL = "downloads/history.json"
local LEGACY_HISTORY_REL = "modernz_downloads.json"
local RUNNER_REL = "downloads/runner.ps1"
local MAX_HISTORY_ENTRIES = 200
local STALE_JOB_AGE_SECS = 1800

local state = {
    is_url = false,
    is_image = false,
    url_path = "",
    normalized_url = "",
    preferred_title = nil,
    downloading = false,
    download_url = nil,
    progress = nil,
    progress_phase = nil,
    stage = nil,
    bytes_text = nil,
    downloaded_path = nil,
    file_size_normalized = nil,
    had_video_phase = false,
    already_existed = false,
}

local download_history_cache = nil
local download_history_mtime = nil
local active_job = nil
local dl_seq = 0
local size_async_token = nil
local is_shutting_down = false
local mpv_pid = mp.get_property_number("pid") or (utils.getpid and utils.getpid()) or os.time()

local function get_cache_file_path(filename)
    return mp.command_native({"expand-path", "~~cache/" .. filename})
end

local function is_windows_platform()
    return mp.get_property("platform") == "windows" or package.config:sub(1, 1) == "\\"
end

local function normalize_url(url)
    if not url or url == "" then return "" end
    local clean = url:gsub("^ytdl://https?://", "https://"):gsub("^ytdl://", "https://")
    clean = clean:gsub("#.*$", "")
    clean = clean:gsub("([?&])t=[^&]*&?", "%1")
    clean = clean:gsub("([?&])start=[^&]*&?", "%1")
    clean = clean:gsub("([?&])time_continue=[^&]*&?", "%1")
    clean = clean:gsub("[?&]+$", "")
    return clean
end

local function get_display_folder(filepath, fallback_dir)
    local dir = nil
    if filepath and filepath ~= "" then
        dir = utils.split_path(filepath)
    end
    dir = (dir and dir ~= "") and dir or fallback_dir or ""
    local clean = dir:gsub("[/\\]+$", "")
    if clean:match("^[A-Za-z]:$") then
        clean = clean .. dir:sub(#clean + 1, #clean + 1)
    end
    return clean ~= "" and clean or dir
end

local function ensure_dir(dir)
    if not dir or dir == "" then return end
    local finfo = utils.file_info(dir)
    if finfo and finfo.is_dir then return end
    if is_windows_platform() then
        mp.command_native({
            name = "subprocess",
            args = { "powershell", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", "New-Item", "-ItemType", "Directory", "-Force", "-Path", (dir:gsub("/", "\\")), "|", "Out-Null" },
            playback_only = false,
            capture_stdout = true,
            capture_stderr = true,
        })
    else
        mp.command_native({ name = "subprocess", args = { "mkdir", "-p", dir }, playback_only = false })
    end
end

local function show_osd_msg(text, duration_ms)
    local ms = (duration_ms and duration_ms > 0) and duration_ms or 2500
    mp.commandv("show-text", text, tostring(ms), "1")
    mp.commandv("script-message-to", "pause_notify", "osd-notify", text, tostring(ms / 1000.0))
end

local function publish_state()
    mp.set_property_native("user-data/download_manager/state", {
        ready = true,
        is_url = state.is_url,
        url_path = state.url_path,
        normalized_url = state.normalized_url,
        downloading = state.downloading,
        download_url = state.download_url,
        progress = state.progress,
        stage = state.stage,
        bytes_text = state.bytes_text,
        downloaded_path = state.downloaded_path,
        file_size_normalized = state.file_size_normalized,
    })
end

local function read_json_table(path)
    if not path or path == "" then return nil end
    local f = io.open(path, "r")
    if not f then return nil end
    local raw = f:read("*all")
    f:close()
    local parsed = raw and raw ~= "" and utils.parse_json(raw) or nil
    return type(parsed) == "table" and parsed or nil
end

local function normalize_history_table(tbl)
    local normalized = {}
    if type(tbl) ~= "table" then return normalized end
    local now = os.time()
    for k, v in pairs(tbl) do
        if type(k) == "string" and k ~= "" then
            if type(v) == "string" and v ~= "" then
                normalized[k] = { path = v, ts = now }
            elseif type(v) == "table" and type(v.path) == "string" and v.path ~= "" then
                normalized[k] = { path = v.path, ts = tonumber(v.ts) or now }
            end
        end
    end
    return normalized
end

local function enforce_history_cap(history)
    local items = {}
    for k, v in pairs(history) do
        if type(v) == "table" and type(v.path) == "string" and v.path ~= "" then
            table.insert(items, { key = k, ts = tonumber(v.ts) or 0 })
        else
            history[k] = nil
        end
    end
    if #items <= MAX_HISTORY_ENTRIES then return end

    -- Remove entries whose saved files no longer exist before evicting valid history
    for i = #items, 1, -1 do
        local k = items[i].key
        local finfo = utils.file_info(history[k].path)
        if not (finfo and finfo.is_file) then
            history[k] = nil
            table.remove(items, i)
        end
    end
    if #items <= MAX_HISTORY_ENTRIES then return end

    table.sort(items, function(a, b) return a.ts < b.ts end)
    local excess = #items - MAX_HISTORY_ENTRIES
    for i = 1, excess do
        history[items[i].key] = nil
    end
end

local function save_download_history()
    if download_history_cache == nil then return end
    local path = get_cache_file_path(HISTORY_REL)
    if not path or path == "" then return end
    ensure_dir(utils.split_path(path))
    enforce_history_cap(download_history_cache)

    local encoded = utils.format_json(download_history_cache)
    if not encoded then return end

    local tmp_path = path .. "." .. tostring(mpv_pid) .. ".tmp"
    local f = io.open(tmp_path, "w")
    if f then
        f:write(encoded)
        f:close()
        local ok = os.rename(tmp_path, path)
        if not ok then
            os.remove(path)
            if not os.rename(tmp_path, path) then
                os.remove(tmp_path)
                local wf = io.open(path, "w")
                if wf then
                    wf:write(encoded)
                    wf:close()
                end
            end
        end
    end
    local finfo = utils.file_info(path)
    download_history_mtime = finfo and finfo.mtime or os.time()
end

local function load_download_history()
    local path = get_cache_file_path(HISTORY_REL)
    if not path or path == "" then
        download_history_cache = download_history_cache or {}
        return download_history_cache
    end

    local finfo = utils.file_info(path)
    local disk_mtime = finfo and finfo.mtime or nil
    if download_history_cache ~= nil and disk_mtime == download_history_mtime then
        return download_history_cache
    end

    if finfo and finfo.is_file then
        download_history_cache = normalize_history_table(read_json_table(path))
        download_history_mtime = disk_mtime
        return download_history_cache
    end

    -- One-time clean migration from legacy ~~cache/modernz_downloads.json
    download_history_cache = {}
    local legacy_path = get_cache_file_path(LEGACY_HISTORY_REL)
    if legacy_path and legacy_path ~= "" then
        local legacy_info = utils.file_info(legacy_path)
        if legacy_info and legacy_info.is_file then
            download_history_cache = normalize_history_table(read_json_table(legacy_path))
            save_download_history()
            os.remove(legacy_path)
            msg.info("Migrated download history to " .. HISTORY_REL)
        end
    end
    return download_history_cache
end

local function get_existing_download_path(url)
    local key = normalize_url(url)
    if key == "" then return nil end
    local history = load_download_history()
    local entry = history[key]
    local saved = type(entry) == "table" and entry.path or entry
    if type(saved) == "string" and saved ~= "" then
        local finfo = utils.file_info(saved)
        if finfo and finfo.is_file then
            return saved
        end
        history[key] = nil
        save_download_history()
    end
    return nil
end

local function record_download_history(url, filepath)
    local key = normalize_url(url)
    if key == "" or not filepath or filepath == "" then return end
    local history = load_download_history()
    history[key] = { path = filepath, ts = os.time() }
    save_download_history()
end

local function get_ytdl_format()
    if user_opts.download_max_resolution and user_opts.download_max_resolution ~= "" and user_opts.download_max_resolution ~= "best" then
        local max_h = tostring(user_opts.download_max_resolution):gsub("%D", "")
        if max_h ~= "" then
            return "bestvideo[height<=?" .. max_h .. "]+bestaudio/best[height<=?" .. max_h .. "]/best"
        end
    end
    local fmt = mp.get_property("file-local-options/ytdl-format") or mp.get_property("ytdl-format") or ""
    return fmt ~= "" and fmt or "bestvideo[height<=?1440]+bestaudio/best[height<=?1440]/best"
end

local function get_download_path()
    local raw = user_opts.download_path or "~/Downloads/MPV-Downloads"
    local normalized = raw:gsub("^~~downloads[/\\]?", "~/Downloads/"):gsub("\\", "/")
    local path = mp.command_native({"expand-path", normalized})
    if not path or path == "" then
        path = mp.command_native({"expand-path", "~/Downloads/MPV-Downloads"})
    end
    ensure_dir(path)
    return path
end

local function parse_ytdlp_error(stderr)
    if not stderr or stderr == "" then return nil end
    local last_err, last_line
    for line in stderr:gmatch("[^\r\n]+") do
        local trimmed = line:match("^%s*(.-)%s*$")
        if trimmed ~= "" then
            last_line = trimmed
            local err_body = trimmed:match("^ERROR:%s*(.+)$")
            if err_body then last_err = err_body end
        end
    end
    local msg_out = last_err or last_line
    if msg_out and #msg_out > 140 then
        msg_out = msg_out:sub(1, 137) .. "..."
    end
    return msg_out
end

local function remove_file_retry(fpath)
    if not fpath or fpath == "" then return end
    if os.remove(fpath) then return end
    local info = utils.file_info(fpath)
    if not (info and info.is_file) then return end
    if win_sleep then
        for _ = 1, 3 do
            win_sleep(60)
            if os.remove(fpath) then return end
            local recheck = utils.file_info(fpath)
            if not (recheck and recheck.is_file) then return end
        end
    end
end

local function cleanup_job_files(job)
    if not job then return end
    if job.timer then
        job.timer:kill()
        job.timer = nil
    end
    if job.prog_file then
        os.remove(job.prog_file)
        os.remove(job.prog_file .. ".err")
        os.remove(job.prog_file .. ".tmp")
    end
    if job.meta_file then os.remove(job.meta_file) end
    if job.pid_file then os.remove(job.pid_file) end
    if job.dest_file then os.remove(job.dest_file) end
    if active_job == job then
        active_job = nil
    end
end

local function poll_progress(job)
    if not job or job.aborted or active_job ~= job or not state.downloading or not job.prog_file then return end
    local f = io.open(job.prog_file, "r")
    if not f then return end
    local raw = f:read("*all")
    f:close()
    if not raw or raw == "" then return end

    local kind, f1, f2, f3, f4, f5 = raw:match("^([^|]+)|([^|]*)|?([^|]*)|?([^|]*)|?([^|]*)|?([^|]*)$")
    local changed = false

    if kind == "dl" then
        local pct_num = tonumber((f1 or ""):match("([%d%.]+)"))
        local dl_bytes = tonumber(f2)
        local tot_bytes = tonumber(f3)
        local vcodec = (f4 or ""):lower()
        local acodec = (f5 or ""):lower()

        if pct_num then
            local mapped
            local phase_key
            local is_video_only = vcodec ~= "" and vcodec ~= "none" and vcodec ~= "na" and (acodec == "none" or acodec == "")
            local is_audio_only = acodec ~= "" and acodec ~= "none" and acodec ~= "na" and (vcodec == "none" or vcodec == "")
            if is_video_only then
                state.had_video_phase = true
                state.stage = "video"
                phase_key = "video"
                mapped = pct_num * 0.80
            elseif is_audio_only and state.had_video_phase then
                state.stage = "audio"
                phase_key = "audio_after_video"
                mapped = 80 + pct_num * 0.15
            else
                state.stage = is_audio_only and "audio" or "video"
                phase_key = is_audio_only and "audio" or "single"
                mapped = pct_num * 0.95
            end
            mapped = math.floor(math.max(0, math.min(99, mapped)) + 0.5)
            local prev = state.progress or 0
            -- Suppress tiny <=2% jitter inside the same phase, but never latch stale higher values
            local final_pct
            if state.progress_phase ~= phase_key or mapped >= prev or (prev - mapped) > 2 then
                final_pct = mapped
            else
                final_pct = prev
            end
            state.progress_phase = phase_key
            if final_pct ~= state.progress then
                state.progress = final_pct
                changed = true
            end
        end

        local bytes_txt
        if dl_bytes and tot_bytes and tot_bytes > 0 then
            bytes_txt = utils.format_bytes_humanized(dl_bytes) .. " / " .. utils.format_bytes_humanized(tot_bytes)
        elseif dl_bytes and dl_bytes > 0 then
            bytes_txt = utils.format_bytes_humanized(dl_bytes)
        end
        if bytes_txt ~= state.bytes_text then
            state.bytes_text = bytes_txt
            changed = true
        end
    elseif kind == "pp" then
        if state.stage ~= "postprocess" or (state.progress or 0) < 98 then
            state.stage = "postprocess"
            state.progress_phase = "postprocess"
            state.progress = math.max(state.progress or 0, 98)
            state.bytes_text = nil
            changed = true
        end
    elseif kind == "exists" then
        state.already_existed = true
    end

    if changed then
        publish_state()
    end
end

local function is_intermediate_media_file(fname)
    local lower = fname:lower()
    if lower:match("%.part$") or lower:match("%.part%-") or lower:match("%.ytdl$") then
        return true
    end
    if lower:match("%.temp%.[^%.]+$") or lower:match("%.unknown_video$") then
        return true
    end
    if lower:match("%.f%d+%.[^%.]+$") then
        return true
    end
    return false
end

local function cleanup_partial_files(job, saved_path)
    if not job or not job.dest_file or job.dest_file == "" then return end
    local df = io.open(job.dest_file, "r")
    if not df then return end
    local seen = {}
    for line in df:lines() do
        local dest = line:match("^%s*(.-)%s*$")
        if dest ~= "" and not seen[dest] then
            seen[dest] = true
            remove_file_retry(dest .. ".part")
            remove_file_retry(dest .. ".ytdl")
            if job.aborted and dest ~= saved_path then
                local dest_dir_p, dest_name_p = utils.split_path(dest)
                if dest_name_p and is_intermediate_media_file(dest_name_p) then
                    remove_file_retry(dest)
                end
            end
            local dir, fname = utils.split_path(dest)
            if dir and dir ~= "" and fname and fname ~= "" then
                local files = utils.readdir(dir, "files")
                if files then
                    local stem = fname:gsub("%.[%w]+$", "")
                    local part_prefix = fname .. ".part"
                    local temp_prefix = fname .. ".temp."
                    local stem_part_prefix = (stem ~= "" and stem ~= fname) and (stem .. ".f") or nil
                    local stem_temp_prefix = (stem ~= "" and stem ~= fname) and (stem .. ".temp.") or nil
                    for _, f in ipairs(files) do
                        local full = utils.join_path(dir, f)
                        if full ~= saved_path then
                            if f:sub(1, #part_prefix) == part_prefix
                               or f:sub(1, #temp_prefix) == temp_prefix
                               or (job.aborted and stem_temp_prefix and f:sub(1, #stem_temp_prefix) == stem_temp_prefix)
                               or (job.aborted and stem_part_prefix and f:sub(1, #stem_part_prefix) == stem_part_prefix and is_intermediate_media_file(f)) then
                                remove_file_retry(full)
                            end
                        end
                    end
                end
            end
        end
    end
    df:close()
end

local function create_job(target_url, target_dir)
    dl_seq = dl_seq + 1
    local jobs_dir = get_cache_file_path(JOBS_DIR_REL)
    ensure_dir(jobs_dir)
    local job_id = string.format("%s_%d", tostring(mpv_pid), dl_seq)
    local job = {
        id = job_id,
        target_url = target_url,
        norm_url = normalize_url(target_url),
        target_dir = target_dir,
        prog_file = get_cache_file_path(JOBS_DIR_REL .. "/" .. job_id .. ".prog"),
        meta_file = get_cache_file_path(JOBS_DIR_REL .. "/" .. job_id .. ".meta"),
        pid_file = get_cache_file_path(JOBS_DIR_REL .. "/" .. job_id .. ".pid"),
        dest_file = get_cache_file_path(JOBS_DIR_REL .. "/" .. job_id .. ".dest"),
        aborted = false,
        token = nil,
        timer = nil,
    }
    cleanup_job_files(job)
    active_job = job
    job.timer = mp.add_periodic_timer(0.25, function()
        poll_progress(job)
    end)
    return job
end

local function read_saved_filepath(meta_path)
    if not meta_path or meta_path == "" then return nil end
    local f = io.open(meta_path, "r")
    if not f then return nil end
    local last
    for line in f:lines() do
        local trimmed = line:match("^%s*(.-)%s*$")
        if trimmed ~= "" then last = trimmed end
    end
    f:close()
    return last
end

local function get_windows_runner_path()
    local path = get_cache_file_path(RUNNER_REL)
    if not path or path == "" then return nil end
    local ps_body = table.concat({
        '$ErrorActionPreference = "Continue"',
        '$pf = $args[0]',
        '$pidf = $args[1]',
        '$destf = $args[2]',
        '$exe = $args[3]',
        '$rest = @($args | Select-Object -Skip 4)',
        'if ($pidf) { try { [System.IO.File]::WriteAllText($pidf, "$PID") } catch {} }',
        '$err = [System.Collections.Generic.List[string]]::new()',
        '& $exe @rest 2>&1 | ForEach-Object {',
        '    $s = "$_"',
        '    if ($s -match "DLPROG:(.+)") {',
        '        try { [System.IO.File]::WriteAllText($pf, $Matches[1]) } catch {}',
        '    } elseif ($s -match "has already been downloaded") {',
        '        try { [System.IO.File]::WriteAllText($pf, "exists|1") } catch {}',
        '    } elseif ($s -match "^\\[download\\]\\s+Destination:\\s+(.+)$") {',
        '        if ($destf) { try { [System.IO.File]::AppendAllText($destf, $Matches[1] + "`n") } catch {} }',
        '    } elseif ($s -match \'^\\[Merger\\]\\s+Merging formats into "(.+)"$\') {',
        '        if ($destf) { try { [System.IO.File]::AppendAllText($destf, $Matches[1] + "`n") } catch {} }',
        '    } elseif ($s -match "^\\[VideoRemuxer\\].*;\\s+Destination:\\s+(.+)$") {',
        '        if ($destf) { try { [System.IO.File]::AppendAllText($destf, $Matches[1] + "`n") } catch {} }',
        '    } elseif ($s -ne "") {',
        '        [void]$err.Add($s)',
        '    }',
        '}',
        '$c = $LASTEXITCODE',
        'if ($c -ne 0 -and $err.Count -gt 0) {',
        '    [Console]::Error.WriteLine(($err | Select-Object -Last 8) -join "`n")',
        '}',
        'exit $c',
    }, "\r\n")
    local existing = nil
    local rf = io.open(path, "r")
    if rf then existing = rf:read("*all"); rf:close() end
    if existing ~= ps_body then
        ensure_dir(utils.split_path(path))
        local wf = io.open(path, "w")
        if wf then wf:write(ps_body); wf:close() end
    end
    return path
end

local function run_ytdlp_download(ytdlp_args, job, callback)
    local wrapped_args
    if is_windows_platform() then
        local runner = get_windows_runner_path()
        wrapped_args = { "powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", runner, job.prog_file, job.pid_file or "", job.dest_file or "", "yt-dlp" }
    else
        local sh_script = 'pf="$1"; pidf="$2"; destf="$3"; shift 3; errf="${pf}.err"; rc=0; [ -n "$pidf" ] && printf "%s" "$$" > "$pidf"; "$@" 2>&1 | { while IFS= read -r line; do case "$line" in *DLPROG:*) printf "%s" "${line#*DLPROG:}" > "${pf}.tmp" && mv -f "${pf}.tmp" "$pf" ;; *"has already been downloaded"*) printf "exists|1" > "${pf}.tmp" && mv -f "${pf}.tmp" "$pf" ;; "[download] Destination: "*) [ -n "$destf" ] && printf "%s\n" "${line#"[download] Destination: "}" >> "$destf" ;; "[Merger] Merging formats into \""*) [ -n "$destf" ] && { p="${line#"[Merger] Merging formats into \""}"; printf "%s\n" "${p%\"}" >> "$destf"; } ;; *"; Destination: "*) [ -n "$destf" ] && printf "%s\n" "${line##*"; Destination: "}" >> "$destf" ;; *) printf "%s\n" "$line" >> "$errf" ;; esac; done; }; rc=${PIPESTATUS[0]:-0}; if [ "$rc" -ne 0 ] && [ -f "$errf" ]; then tail -n 8 "$errf" >&2; fi; rm -f "$errf"; exit "$rc"'
        wrapped_args = { "sh", "-c", sh_script, "_", job.prog_file, job.pid_file or "", job.dest_file or "", "yt-dlp" }
    end
    for _, a in ipairs(ytdlp_args) do
        if a ~= nil and a ~= "" then
            table.insert(wrapped_args, a)
        end
    end
    msg.info("Executing download: yt-dlp " .. table.concat(ytdlp_args, " "))
    return mp.command_native_async({
        name = "subprocess",
        playback_only = false,
        args = wrapped_args,
        capture_stdout = true,
        capture_stderr = true,
    }, callback)
end

local function make_download_done(job)
    return function(success, result, error)
        job.token = nil
        if is_shutting_down or job.aborted then
            cleanup_job_files(job)
            return
        end
        local saved_path = read_saved_filepath(job.meta_file)
        local already_existed = state.already_existed
        if not (success and result and result.status == 0) then
            job.aborted = true
            cleanup_partial_files(job, saved_path)
        end
        cleanup_job_files(job)
        state.downloading = false
        state.download_url = nil
        state.progress = nil
        state.progress_phase = nil
        state.stage = nil
        state.bytes_text = nil
        state.had_video_phase = false
        state.already_existed = false

        if success and result and result.status == 0 then
            if saved_path then
                record_download_history(job.target_url, saved_path)
            end
            if state.normalized_url == job.norm_url then
                state.downloaded_path = saved_path or get_existing_download_path(job.target_url)
            end
            local folder_label = get_display_folder(saved_path, job.target_dir)
            if already_existed and saved_path then
                show_osd_msg("Already downloaded: " .. folder_label, 3000)
            else
                show_osd_msg("Download saved to " .. folder_label, 2500)
            end
            msg.info("Download completed: " .. (saved_path or job.target_dir))
        else
            local err_detail = parse_ytdlp_error(result and result.stderr)
                or error
                or (result and result.error_string)
                or (result and result.status and result.status ~= 0 and "Process exited with code " .. tostring(result.status))
                or "Unknown error"
            show_osd_msg("Download failed - " .. err_detail, 3500)
            msg.warn("Download failed: " .. err_detail)
        end
        publish_state()
    end
end

local KNOWN_VIDEO_EXTS = {
    mkv=true, mp4=true, webm=true, ts=true, m2ts=true,
    avi=true, mov=true, m4v=true, flv=true, wmv=true,
}

local function strip_trailing_media_ext(name)
    if not name or name == "" then return name end
    local ext = name:match("%.([%w]+)$")
    if ext and KNOWN_VIDEO_EXTS[ext:lower()] then
        return name:sub(1, -(#ext + 2))
    end
    return name
end

local function sanitize_filename_stem(name)
    if not name or name == "" then return nil end
    local s = strip_trailing_media_ext(name)
    s = s:gsub('[<>:"/\\|%*?%c]', "_")
    s = s:gsub("%%", "%%%%")
    s = s:gsub("^%s+", ""):gsub("[%s%.]+$", "")
    if #s > 160 then s = s:sub(1, 160):gsub("[%s%.]+$", "") end
    return s ~= "" and s or nil
end

local function check_path_url()
    local vt = mp.get_property_native("current-tracks/video")
    state.is_image = vt ~= nil and vt.image == true and vt.albumart ~= true
    state.is_url = false
    state.url_path = ""
    state.normalized_url = ""
    state.preferred_title = nil
    state.downloaded_path = nil
    state.file_size_normalized = nil
    if size_async_token then
        mp.abort_async_command(size_async_token)
        size_async_token = nil
    end

    local path = mp.get_property("path")
    if not path then
        publish_state()
        return
    end

    path = path:gsub("^ytdl://https?://", "https://"):gsub("^ytdl://", "https://")
    local scheme = path:match("^([%w][%w+%-%.]*)://")
    local online_schemes = {
        http=true, https=true,
        ftp=true, ftps=true,
        rtmp=true, rtmps=true,
        rtsp=true, rtsps=true,
        mms=true, mmsh=true, mmst=true,
    }

    if scheme and online_schemes[scheme:lower()] then
        local norm = normalize_url(path)
        state.is_url = true
        state.url_path = path
        state.normalized_url = norm
        state.downloaded_path = get_existing_download_path(path)
        msg.info("URL detected.")

        if user_opts.download_button then
            local initial_media_title = mp.get_property("media-title") or ""
            state.file_size_normalized = "Approximating file size..."
            publish_state()
            local size_cmd = { "yt-dlp", "--no-playlist" }
            if not state.is_image then
                local fmt = get_ytdl_format()
                if fmt and fmt ~= "" then
                    table.insert(size_cmd, "-f")
                    table.insert(size_cmd, fmt)
                end
            end
            table.insert(size_cmd, "--no-download")
            table.insert(size_cmd, "-O")
            table.insert(size_cmd, "%(filesize,filesize_approx)s|%(extractor_key)s|%(ext)s|%(title)s")
            table.insert(size_cmd, path)
            size_async_token = mp.command_native_async({
                name = "subprocess",
                playback_only = false,
                args = size_cmd,
                capture_stdout = true,
                capture_stderr = true,
            }, function(_, result)
                size_async_token = nil
                if state.normalized_url ~= norm then return end
                local raw_out = (result and result.stdout or ""):match("^([^\r\n]+)") or ""
                local sz_str, ext_key, vid_ext, ytdlp_title = raw_out:match("^([^|]*)|([^|]*)|([^|]*)|(.*)$")
                local bytes = tonumber(sz_str or raw_out)
                if bytes then
                    state.file_size_normalized = utils.format_bytes_humanized(bytes)
                    msg.info("Download size: " .. state.file_size_normalized)
                else
                    local fs_prop = mp.get_property_osd("file-size")
                    if fs_prop and fs_prop ~= "" then
                        state.file_size_normalized = fs_prop
                    else
                        state.file_size_normalized = "Unknown"
                    end
                end
                if ext_key == "Generic" and (vid_ext == "unknown_video" or (ytdlp_title or ""):match("^[%x%-]+$")) then
                    local live_mt = mp.get_property("media-title") or initial_media_title
                    local chosen = (live_mt ~= "" and not live_mt:match("^https?://")) and live_mt or nil
                    if not chosen then
                        local tail = path:match("^.+/([^/?#]+)")
                        if tail then chosen = tail:gsub("%.[%w]+$", ""):gsub("%.", " ") end
                    end
                    state.preferred_title = sanitize_filename_stem(chosen)
                end
                publish_state()
            end)
            return
        end
    end

    publish_state()
end

local function start_download()
    if is_shutting_down or not state.is_url or state.url_path == "" then return end

    local target_url = state.url_path
    local existing = get_existing_download_path(target_url)
    if existing then
        state.downloaded_path = existing
        show_osd_msg("Already downloaded: " .. get_display_folder(existing), 3000)
        publish_state()
        return
    end

    if state.downloading then
        show_osd_msg("Download in progress", 2500)
        return
    end

    local localpath = get_download_path()
    show_osd_msg("Downloading...", 2500)
    local job = create_job(target_url, localpath)
    state.downloading = true
    state.download_url = job.norm_url
    state.progress = 0
    state.progress_phase = nil
    state.stage = nil
    state.bytes_text = nil
    state.had_video_phase = false
    state.already_existed = false
    publish_state()

    local command = { "--no-playlist", "--no-overwrites", "--no-post-overwrites" }
    if not state.is_image then
        local fmt = get_ytdl_format()
        if fmt and fmt ~= "" then
            table.insert(command, "-f")
            table.insert(command, fmt)
        end
        if user_opts.download_format == "auto" or user_opts.download_format == "selective" then
            table.insert(command, "--remux-video")
            table.insert(command, "ts>mkv/unknown_video>mkv")
        elseif user_opts.download_format and user_opts.download_format ~= "" then
            table.insert(command, "--remux-video")
            table.insert(command, user_opts.download_format)
            table.insert(command, "--merge-output-format")
            table.insert(command, user_opts.download_format)
        end
    end

    if not state.is_image and user_opts.download_embed_thumbnail then
        table.insert(command, "--embed-thumbnail")
        table.insert(command, "--convert-thumbnails")
        table.insert(command, "jpg")
    end
    if user_opts.download_embed_metadata then
        table.insert(command, "--embed-metadata")
    end
    if user_opts.download_embed_chapters then
        table.insert(command, "--embed-chapters")
    end
    table.insert(command, "--embed-subs")

    local fragments = tonumber(user_opts.download_concurrent_fragments)
    if fragments and fragments > 1 then
        table.insert(command, "--concurrent-fragments")
        table.insert(command, tostring(fragments))
    end

    table.insert(command, "--progress")
    table.insert(command, "--newline")
    table.insert(command, "--progress-delta")
    table.insert(command, "0.25")
    table.insert(command, "--progress-template")
    table.insert(command, "download:DLPROG:dl|%(progress._percent_str)s|%(progress.downloaded_bytes)s|%(progress.total_bytes,progress.total_bytes_estimate)s|%(info.vcodec)s|%(info.acodec)s")
    table.insert(command, "--progress-template")
    table.insert(command, "postprocess:DLPROG:pp|%(progress.status)s")
    if job.meta_file then
        table.insert(command, "--print-to-file")
        table.insert(command, "after_move:%(filepath)s")
        table.insert(command, job.meta_file)
    end

    if user_opts.download_extra_args and user_opts.download_extra_args ~= "" then
        for arg in string.gmatch(user_opts.download_extra_args, "%S+") do
            table.insert(command, arg)
        end
    end

    local out_tmpl = "%(title)s.%(ext)s"
    if state.preferred_title and state.preferred_title ~= "" then
        out_tmpl = state.preferred_title .. ".%(ext)s"
    elseif not target_url:match("youtube%.com") and not target_url:match("youtu%.be") then
        local mt = mp.get_property("media-title") or ""
        local url_no_query = target_url:gsub("[?#].*$", "")
        if mt ~= "" and not mt:match("^https?://") and (url_no_query:lower():match("%.mkv$") or url_no_query:lower():match("%.mp4$") or url_no_query:lower():match("%.webm$") or url_no_query:lower():match("%.ts$") or target_url:match("/dld/")) then
            local fallback_stem = sanitize_filename_stem(mt)
            if fallback_stem then out_tmpl = fallback_stem .. ".%(ext)s" end
        end
    end

    table.insert(command, "-o")
    table.insert(command, out_tmpl)
    table.insert(command, "-P")
    table.insert(command, localpath)
    table.insert(command, target_url)

    job.token = run_ytdlp_download(command, job, make_download_done(job))
end

local function abort_active_download()
    is_shutting_down = true
    if size_async_token then
        mp.abort_async_command(size_async_token)
        size_async_token = nil
    end

    local job = active_job
    if job and state.downloading then
        job.aborted = true
        state.downloading = false
        state.download_url = nil
        state.progress = nil
        state.progress_phase = nil
        state.stage = nil
        state.bytes_text = nil

        local pid_str
        if job.pid_file then
            local f = io.open(job.pid_file, "r")
            if f then
                pid_str = (f:read("*all") or ""):match("(%d+)")
                f:close()
            end
        end

        if pid_str then
            msg.info("mpv shutting down: terminating active download process tree PID " .. pid_str)
            if is_windows_platform() then
                mp.command_native({
                    name = "subprocess",
                    playback_only = false,
                    args = { "taskkill", "/PID", pid_str, "/T", "/F" },
                    capture_stdout = true,
                    capture_stderr = true,
                })
            else
                mp.command_native({
                    name = "subprocess",
                    playback_only = false,
                    args = { "sh", "-c", 'pkill -TERM -P "$1" 2>/dev/null; kill -TERM "$1" 2>/dev/null', "_", pid_str },
                    capture_stdout = true,
                    capture_stderr = true,
                })
            end
        end

        if job.token then
            mp.abort_async_command(job.token)
            job.token = nil
        end

        cleanup_partial_files(job, nil)
    end
    cleanup_job_files(job)
end

local function sweep_stale_download_files()
    local now = os.time()
    local jobs_dir = get_cache_file_path(JOBS_DIR_REL)
    if jobs_dir and jobs_dir ~= "" then
        local files = utils.readdir(jobs_dir, "files")
        if files then
            for _, fname in ipairs(files) do
                local fpath = utils.join_path(jobs_dir, fname)
                local finfo = utils.file_info(fpath)
                if finfo and finfo.mtime and (now - finfo.mtime > STALE_JOB_AGE_SECS) then
                    os.remove(fpath)
                end
            end
        end
    end

    -- Clean up legacy root scratch files from older versions when idle
    local cache_root = mp.command_native({"expand-path", "~~cache/"})
    if cache_root and cache_root ~= "" then
        local root_files = utils.readdir(cache_root, "files")
        if root_files then
            for _, fname in ipairs(root_files) do
                if fname == "modernz_dl_runner.ps1" then
                    os.remove(utils.join_path(cache_root, fname))
                elseif fname:match("^modernz_dl_") then
                    local fpath = utils.join_path(cache_root, fname)
                    local finfo = utils.file_info(fpath)
                    if finfo and finfo.mtime and (now - finfo.mtime > STALE_JOB_AGE_SECS) then
                        os.remove(fpath)
                    end
                end
            end
        end
    end
end

mp.register_script_message("start", start_download)
mp.register_event("file-loaded", check_path_url)
mp.register_event("shutdown", abort_active_download)
mp.add_timeout(2.5, function()
    if not is_shutting_down then
        load_download_history()
        sweep_stale_download_files()
    end
end)
publish_state()
