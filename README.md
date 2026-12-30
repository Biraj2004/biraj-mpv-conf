<div align="center">

<p align="center">
  <a href="https://biraj2004.github.io/biraj-mpv-conf/">
    <img src="docs/favicon-192.png" alt="biraj-mpv-conf Logo" width="96" height="96">
  </a>
</p>

# biraj-mpv-conf

**A refined, ultra-optimized, and modern configuration suite for [mpv media player](https://mpv.io/).**

[![mpv](https://img.shields.io/badge/mpv-v0.38%2B-18181b?style=for-the-badge&logo=mpv&logoColor=f59e0b)](https://mpv.io/)
[![Renderer](https://img.shields.io/badge/Renderer-gpu--next-16a34a?style=for-the-badge&logo=vulkan&logoColor=white)](https://mpv.io/manual/master/#options-vo)
[![HW Dec](https://img.shields.io/badge/HW%20Dec-auto--safe-0284c7?style=for-the-badge)](https://mpv.io/manual/master/#options-hwdec)
[![UI Theme](https://img.shields.io/badge/UI-ModernZ%20%2B%20Circular%20DL-f59e0b?style=for-the-badge)](https://github.com/Samillion/ModernZ)
[![Platforms](https://img.shields.io/badge/Platforms-Windows%20%7C%20Linux%20%7C%20macOS-27272a?style=for-the-badge)](#installation)
<br/>
[![Live Docs](https://img.shields.io/badge/Live%20Docs-GitHub%20Pages-f59e0b?style=for-the-badge&logo=githubpages&logoColor=18181b)](https://biraj2004.github.io/biraj-mpv-conf/)
[![Extension](https://img.shields.io/badge/Browser%20Extension-Manifest%20V3-2563eb?style=for-the-badge&logo=googlechrome&logoColor=white)](https://biraj2004.github.io/biraj-mpv-conf/extension.html)
[![Contributing](https://img.shields.io/badge/PRs-Welcome-10b981?style=for-the-badge)](CONTRIBUTING.md)
[![Security Policy](https://img.shields.io/badge/Security-Policy-16a34a?style=for-the-badge&logo=shieldsdotio&logoColor=white)](SECURITY.md)
[![License](https://img.shields.io/badge/License-Apache_2.0-6366f1?style=for-the-badge)](LICENSE)

<br/>

*Bridges the gap between mpv's bare-metal performance and a sleek, feature-rich modern media player.*

[Live Documentation](https://biraj2004.github.io/biraj-mpv-conf/) • [Browser Extension Docs](https://biraj2004.github.io/biraj-mpv-conf/extension.html) • [Metrics](#engineering-metrics--benchmarks) • [Installation](#installation) • [Default Player](#step-2-set-mpv-as-default-video-player-windows) • [Showcase](#visual-showcase) • [Usage Guide](#how-to-play--usage-guide) • [Companion Suites](#companion-suites--integrations) • [Shortcuts](#keyboard--mouse-shortcuts) • [Profiles](#smart-automation-profiles) • [Contributing](CONTRIBUTING.md) • [Credits](#credits--acknowledgements)

---

</div>

## Overview

**`biraj-mpv-conf`** elevates mpv from a minimalist command-line player into a polished desktop media powerhouse. It pairs next-generation video rendering pipelines (`gpu-next` + `libplacebo`) with a modern Fluent/Material user interface, dynamic right-click menus, sub-100ms seekbar hover previews, native file pickers, real-time dialogue audio normalization, and smart contextual profiles.

---

## Visual Showcase

<div align="center">

### Modern Interface, Visual Scrubbing & Stream Download

| ModernZ OSC & Pause Notification | Thumbfast Hover Preview & Opaque Pills |
| :---: | :---: |
| [![ModernZ OSC & Pause Notification](screenshots/modernz-osc-pause-indicator.jpg)](screenshots/modernz-osc-pause-indicator.jpg) | [![Thumbfast Hover Preview & Opaque Pills](screenshots/thumbfast-hover-preview-subtitles.jpg)](screenshots/thumbfast-hover-preview-subtitles.jpg) |
| *ModernZ Fluent controller, non-clickable local filename title above seekbar, top-left `Paused at` notification & format badge.* | *Instant seekbar hover thumbnail preview (`thumbfast`) with non-bleeding opaque chapter & timestamp pills.* |

| Live Stream Download Circular Progress Ring |
| :---: |
| [![Live Stream Download Circular Progress](screenshots/download-circular-progress.jpg)](screenshots/download-circular-progress.jpg) |
| *Dedicated `download_manager.lua` driving an opaque white clockwise progress arc & live size/percentage tooltip inside the ModernZ download button.* |

### Real-Time Engine & Playback Performance

| 4K HDR10+ Playback Statistics (`gpu-next`) | 1080p SDR Video Playback Statistics |
| :---: | :---: |
| [![4K HDR10+ Stats Overlay](screenshots/stats-overlay-4k-hdr10plus.jpg)](screenshots/stats-overlay-4k-hdr10plus.jpg) | [![1080p SDR Stats Overlay](screenshots/stats-overlay-1080p-sdr.jpg)](screenshots/stats-overlay-1080p-sdr.jpg) |
| *`gpu-next` rendering pipeline, D3D11VA HW decode, 144 Hz display sync, and HDR10+ peak brightness metadata.* | *1080p AVC decoding, frame timings, 0 dropped frames, WASAPI audio output, and chapter indexing.* |

### Format Detection & Interactive Stream Diagnostics

| Dynamic HDR10+ Format Badge Overlay | Interactive Console & Stream Log Overlay |
| :---: | :---: |
| [![HDR10+ Format Badge Overlay](screenshots/hdr10plus-badge-overlay.jpg)](screenshots/hdr10plus-badge-overlay.jpg) | [![Interactive Console & Stream Log](screenshots/interactive-console-stream-log.jpg)](screenshots/interactive-console-stream-log.jpg) |
| *Top-right floating badge (`hdr_badge.lua`) automatically announcing detected HDR10+ format on start.* | *Interactive REPL console (`~`), automatic profile switching, ModernZ URL detection, and yt-dlp log stream.* |

### Smart Playlist Sorting & Native File Dialog

| Natural Ascending Playlist Sorter | Native File Picker Dialog (Unicode Support) |
| :---: | :---: |
| [![Playlist Menu Ascending Sort](screenshots/playlist-menu-ascending-sort.jpg)](screenshots/playlist-menu-ascending-sort.jpg) | [![Native File Picker Dialog](screenshots/native-file-picker-dialog.jpg)](screenshots/native-file-picker-dialog.jpg) |
| *Interactive playlist menu arranged in natural numerical ascending order (EP1 &rarr; EP2 &rarr; EP10).* | *Windows native file picker dialog (<kbd>Ctrl</kbd>+<kbd>O</kbd>) supporting Unicode characters and special symbols.* |

</div>

---

## Installation

### Step 0: Install MPV & yt-dlp

You can choose between **zhongfly builds** (the build used to develop and test this suite) or the automated **winget** installation. Both builds work seamlessly.

#### Option 1: zhongfly mpv-winbuild (Used & Recommended)

We actively use and develop with the **zhongfly** build because it includes modern `gpu-next`, `libplacebo`, Vulkan/D3D11 rendering, and up-to-date video engine features.

1. Download the latest release from [**zhongfly mpv-winbuild Releases**](https://github.com/zhongfly/mpv-winbuild/releases) (for modern Intel/AMD CPUs, select the `x86_64-v3` build).
2. Extract the archive, rename the directory to `mpv`, and place it in **`C:\Program Files\mpv\`** so that the executable is located at `C:\Program Files\mpv\mpv.exe`.
3. Configure file associations:
   - **Recommended (User Scope, zero admin, 81 video formats)**: Double-click **[`Win_Set_MPV_As_Default_Video_Player.bat`](Win_Set_MPV_As_Default_Video_Player.bat)**.
   - *Alternative (System Scope)*: Right-click `mpv-register.bat` &rarr; **Run as administrator**.
4. Install yt-dlp via winget:
   ```powershell
   winget install --id yt-dlp.yt-dlp
   ```

#### Option 2: Automated winget Install (Fastest)

Install MPV (shinchiro build) and yt-dlp directly via PowerShell:

```powershell
winget install --id shinchiro.mpv
winget install --id yt-dlp.yt-dlp
```

> [!IMPORTANT]
> **Check Installation Paths:**
> Both **zhongfly** and **shinchiro** builds work with this suite. However, for full integration (including the [Play in MPV Browser Extension](https://biraj2004.github.io/biraj-mpv-conf/extension.html), [Windows Context Menu](Windows-Context-Menu/), and auto-sync scripts), make sure `mpv.exe` is either placed at **`C:\Program Files\mpv\mpv.exe`** or its directory is added to your Windows system `PATH` environment variable.

---

### Step 1: Deploy Configuration Suite

Choose between the standard system-wide installation or standalone portable mode:

| Mode | Configuration Path | Best For |
| :--- | :--- | :--- |
| **Standard (Windows)** | `%APPDATA%\mpv\` (`C:\Users\<User>\AppData\Roaming\mpv\`) | Installed mpv builds & full context menu integration |
| **Portable** | `<MpvRoot>\portable_config\` | Self-contained folders, USB drives, or custom drives |
| **Linux / macOS** | `~/.config/mpv/` | Cross-platform systems |

#### Option A: Automated Sync Script (`.bat`) — *Fastest*
Clone or download this repo and run:
```cmd
Fetch_And_Update_Biraj_MPV_Config_From_Latest_GitHub_Commit.bat
```
- Automatically checks for `mpv.exe` at standard locations.
- Fetches the latest commit details from GitHub with a confirmation prompt.
- Creates an automatic timestamped backup in `%APPDATA%\mpv\backups\`.
- Deploys scripts, fonts, and configs cleanly into `%APPDATA%\mpv\`.

#### Option B: Manual Installation (ZIP)
1. Download [**Latest ZIP Archive**](https://github.com/Biraj2004/biraj-mpv-conf/archive/refs/heads/main.zip).
2. Copy the configuration folders (`fonts/`, `scripts/`, `script-opts/`) and configuration files (`mpv.conf`, `input.conf`, `menu.conf`, `yt-dlp.conf`) directly into your config folder (`%APPDATA%\mpv\` or `<mpv>\portable_config\`).
3. Install vector icons: Open `fonts/`, double-click **`modernz-icons.ttf`**, and click **Install**.

#### Option C: Linux / macOS
```bash
git clone https://github.com/Biraj2004/biraj-mpv-conf.git ~/.config/mpv
```
Automatic native fallbacks engage: Cocoa file dialogs via `osascript` on macOS, Zenity/KDialog on Linux, `coreaudio`/`pipewire` audio drivers, and POSIX domain sockets for `thumbfast`.

---

### Step 2: Set MPV as Default Video Player (Windows)

To configure MPV as the primary media handler for all video formats without requiring administrator privileges:

```cmd
Win_Set_MPV_As_Default_Video_Player.bat
```

| Feature | Details |
| :--- | :--- |
| **81 Video-Only Formats** | Associates MP4, MKV, WebM, MOV, AVI, WMV, FLV, MPEG, TS (`.m2ts`, `.mts`), DVD VOB, Camcorder, Raw streams (H.264/HEVC), and specialty video containers. |
| **Developer-Safe (TypeScript Safe)** | Intelligently omits `.ts` so TypeScript source code files remain associated with your code editor. |
| **Zero Admin Privileges Required** | Operates strictly in user scope (`HKCU:\Software\Classes`, `Capabilities`, `OpenWithProgIDs`, and `SystemFileAssociations\video`). |
| **Smart MPV Discovery** | Auto-detects `mpv.exe` across system `PATH`, Scoop (`~/scoop/apps/mpv/current/`), `C:\Program Files\mpv\`, `C:\mpv\`, LocalAppData, and Chocolatey, or accepts a custom executable path: <br/> `Win_Set_MPV_As_Default_Video_Player.bat "C:\custom\path\to\mpv.exe"` |
| **Instant Icon Cache Refresh** | Directly calls native Win32 `SHChangeNotify` to flush the Windows Explorer shell cache immediately — video icons refresh with no restart required. |
| **Idempotent & Safe** | Detects existing associations and skips them cleanly. Re-running at any time is completely safe. |

---

## How to Play & Usage Guide

### 1. Playing Local Media Files & Folders
- **Drag & Drop**: Drop any video, audio, image, or folder directly onto mpv.
- **Native File Picker (<kbd>Ctrl</kbd> + <kbd>O</kbd>)**: Opens Windows File Explorer (or macOS/Linux picker) with natural ascending file sorting.
- **File Explorer Context Menu**: Right-click any folder or selection and choose **"Play with MPV as a Playlist"** (configured via [`Windows-Context-Menu/`](Windows-Context-Menu/)).

### 2. Streaming Online URLs (YouTube, Twitch, Stremio & Web Video)
- **Drag & Drop URL**: Paste or drop any web stream or playlist URL into mpv.
- **Terminal Launch**:
  ```powershell
  # Stream best available up to 1440p 2K (default balanced profile)
  mpv "https://www.youtube.com/watch?v=dQw4w9WgXcQ"

  # Capped quality presets
  mpv --profile=q-1080p "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  mpv --profile=q-best  "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  ```
- **On-the-Fly Quality Switching**: Press <kbd>Ctrl</kbd> + <kbd>y</kbd> (or right-click &rarr; **Video** &rarr; **YT-Stream Quality**) to cycle resolutions (`720p` &rarr; `1080p` &rarr; `1440p` &rarr; `Best`). Resumes at the exact second.
- **One-Click Stream Download & Lifecycle Management ([`scripts/download_manager.lua`](scripts/download_manager.lua))**:
  - Click the download button on ModernZ OSC to save the active stream to `~/Downloads/MPV-Downloads` (`--no-playlist`).
  - **Live Circular Progress Ring**: Renders a centered dark backing disc (`draw_circular_disc`) and opaque white clockwise progress arc (0%–100% across video, audio, and merge/remux phases) with an opaque size/percentage tooltip directly inside the button.
  - **`.m3u` & Real-Debrid Stream Resilience**: Automatically remuxes generic `unknown_video` redirects alongside transport streams (`ts>mkv/unknown_video>mkv`) prior to metadata/subtitle embedding, and falls back to sanitized `#EXTINF` / `media-title` filenames when CDNs emit raw UUID URLs.
  - **Duplicate & Reopen Protection**: Records completed paths in a bounded `200`-entry registry (`~~cache/downloads/history.json`) and verifies on disk (`--no-overwrites`); clicking Download again on an already-saved URL shows `Already downloaded: <folder>` instead of creating duplicate files (deleting the file allows re-downloading).
  - **Clean Cancel on Exit**: Minimizing `mpv`, pausing, seeking, or switching files does **not** stop an active download. Closing `mpv` immediately terminates the `yt-dlp`/`ffmpeg` child process tree and removes incomplete `.part`/`.ytdl` files with zero leftover background processes.

### 3. Streaming Authentication & `yt-dlp.conf`
Advanced streaming and network options are isolated in [`yt-dlp.conf`](yt-dlp.conf):
- **Resilience**: 10 connection/fragment retries and 4 concurrent DASH chunks prevent HTTP 403 throttling.
- **Age-Restricted & Member Videos (Cookies)**:
  - **Static File (Recommended)**: By default, `--cookies "%APPDATA%\mpv\yt-cookies.txt"` is pre-configured in [`yt-dlp.conf`](yt-dlp.conf). Export your browser cookies in **NETSCAPE** format (using an extension like *Get cookies.txt LOCALLY* or *Cookie-Editor*) and paste them directly into `yt-cookies.txt` inside your config folder (`%APPDATA%\mpv\yt-cookies.txt`). You can also change the `--cookies` path in `yt-dlp.conf` to any custom location or filename of your choice.
  - **Browser Extraction**: Alternatively, comment out `--cookies` and set `--cookies-from-browser firefox` (or `brave` / `chrome` / `edge`) for zero-export live browser sessions.

### 4. Audio, Subtitles & Playback Controls
- **Playback Speed Controls (ModernZ OSC)**: **Left-click** on the speed button (`1.0×`) or **Scroll Up** to increase playback speed gradually by **+0.25×** (up to **5.0× max**). **Right-click** to immediately reset playback speed back to **1.0×** (or **Scroll Down** to decrease down to **0.25×**).
- **Cycle Subtitles**: <kbd>v</kbd> / <kbd>Shift</kbd> + <kbd>v</kbd> (or <kbd>j</kbd> / <kbd>J</kbd>) with instant OSD, anti-spam debounce, and `Off/None` state.
- **Cycle Audio Tracks**: <kbd>b</kbd> / <kbd>Shift</kbd> + <kbd>b</kbd> (or <kbd>#</kbd> / <kbd>_</kbd>).
- **Add External Subtitle / Audio**: <kbd>Alt</kbd> + <kbd>s</kbd> (Subtitles) or <kbd>Ctrl</kbd> + <kbd>a</kbd> (Audio) to open the native picker.
- **Night Mode Dialogue Clarity**: <kbd>y</kbd> or <kbd>Shift</kbd> + <kbd>n</kbd> (<kbd>N</kbd>) balances explosions and quiet speech via `dynaudnorm` & vocal EQ.
- **Exact Seeking**: <kbd>→</kbd> / <kbd>←</kbd> (6s exact) • <kbd>Media Keys</kbd> (15s exact).
- **Performance HUD**: Press <kbd>i</kbd> for real-time stats (fps, dropped frames, libplacebo tone-mapping, HDR peak nits).

---

## Companion Suites & Integrations

First-party tools built to integrate MPV across your desktop workflow:

### 1. [Play in MPV Browser Extension](Browser-Play-in-MPV/)
- **Live Documentation**: [Browser Extension Guide](https://biraj2004.github.io/biraj-mpv-conf/extension.html)
- **Supported Browsers**: Google Chrome, Brave, Microsoft Edge, Opera, and Chromium-based browsers.
- **Seamless Streaming**: Injects a native MPV button into YouTube (watch player & Shorts) and Stremio Web (`web.stremio.com`), resuming at the exact timestamp while auto-pausing the web player.
- **Secure Architecture**: Sandboxed Chromium Native Messaging IPC with Python. Zero external network calls, zero telemetry, no open localhost ports, and 0 MB idle RAM.

### 2. [Stremio Desktop Integration](Stremio-Play-in-MPV/)
- **Documentation & Setup**: [`Stremio-Play-in-MPV/README.md`](Stremio-Play-in-MPV/README.md)
- **Windows & macOS**: One-click scripts ([`.bat`](Stremio-Play-in-MPV/Win_Setup_Stremio_To_Play_In_MPV.bat) / [`.sh`](Stremio-Play-in-MPV/macOS_Setup_Stremio_To_Play_In_MPV.sh)) patch Stremio desktop to add **"Play in MPV"** directly alongside VLC.

### 3. [Windows File Explorer Context Menu](Windows-Context-Menu/)
- **Documentation & Setup**: [`Windows-Context-Menu/README.md`](Windows-Context-Menu/README.md)
- **Play as Playlist**: Adds a right-click **"Play with MPV as a Playlist"** option to folders, multi-selected files, and external drives using HKCU registry entries (no admin rights needed).

### 4. [Set MPV as Default Video Player](Win_Set_MPV_As_Default_Video_Player.bat)
- **Script**: [`Win_Set_MPV_As_Default_Video_Player.bat`](Win_Set_MPV_As_Default_Video_Player.bat)
- **One-Click Default Player Setup**: Registers MPV capabilities, shell verbs (`&Play with mpv`), ProgIDs, and file associations for 81 video-only formats in user scope (`HKCU`) without administrator rights.
- **Developer Safe**: Automatically preserves `.ts` for TypeScript development files.

---

## Key Features

### Modern UI & On-Screen Controller
- **[ModernZ OSC](https://github.com/Samillion/ModernZ) ([`scripts/modernz.lua`](scripts/modernz.lua))**: Responsive Fluent & Material controller with non-clickable OSC filename/title display (`${filename/no-ext}` locally, `${media-title}` on streams), opaque hover tooltip pills, `25%` top-right fullscreen window control hover targets, granular playback speed controls (left-click/wheel-up increases by +0.25× up to 5×; right-click resets to 1×), and live circular download progress UI.
- **Dedicated Download Manager ([`scripts/download_manager.lua`](scripts/download_manager.lua))**: Decoupled `yt-dlp` downloader sharing `user-data/download_manager/state` over native IPC with single-file enforcement, reopen disk checks, background survival across minimize/file-switch, and clean shutdown process-tree cleanup.
- **Translucent Pillbox OSD**: Crisp Segoe UI typography with 2.5s readable durations (`osd-duration=2500`), eliminating disruptive double seekbars (`osd-bar=no`).
- **Mute Indicator ([`pause_indicator_lite.lua`](scripts/pause_indicator_lite.lua))**: Clean top-right mute status icon while pause state is displayed cleanly by `pause_notify.lua`.

### Next-Gen GPU Rendering & Tone-Mapping
- **`gpu-next` Engine ([`mpv.conf`](mpv.conf))**: libplacebo-powered rendering backend for high-bitdepth pipelines, debanding, and color accuracy.
- **D3D11 Flip Presentation (`d3d11-flip=yes`)**: Tear-free, zero-frame-drop presentation on Windows with instant 0ms Alt-Tab.
- **HDR10 & Dolby Vision Tone-Mapping**: Dynamic tone-mapping of HDR10 and Dolby Vision (Profiles 5 & 8) into standard sRGB/BT.709 displays without washed-out highlights (`target-contrast=auto`).
- **Dynamic Format Badge ([`scripts/hdr_badge.lua`](scripts/hdr_badge.lua))**: Non-intrusive floating badge announcing detected video stream format (`DV`, `HDR10+`, `HDR10`, `HLG`, `SDR`).
- **Windows WASAPI Shared Audio (`ao=wasapi`)**: 90ms low-latency hardware buffer (`audio-buffer=0.09`) with zero audio cutoffs on unpause (`audio-stream-silence=yes`).
- **Segregated Cache Architecture ([`scripts/cache_manager.lua`](scripts/cache_manager.lua))**: Isolates shaders, watch history, thumbnails, and demuxer data into `%LOCALAPPDATA%\mpv\cache\`, automatically cleaning old scratch files.

### Scrubbing, Playlists & Navigation
- **High-Speed Seekbar Thumbnails ([`scripts/thumbfast.lua`](scripts/thumbfast.lua))**: On-demand generator using unbuffered Win32 Named Pipes (`direct_io=yes`) for sub-100ms hover latency.
- **Natural Ascending Playlist Sorter ([`scripts/sort_playlist.lua`](scripts/sort_playlist.lua))**: Automatically filters non-video clutter and orders multi-file batches alphanumerically (`EP1` &rarr; `EP2` &rarr; `EP10`). Press <kbd>Shift</kbd> + <kbd>k</kbd> (<kbd>K</kbd>) to sort on demand.
- **Native File Dialogs ([`scripts/open-file.lua`](scripts/open-file.lua))**: Opens Windows PowerShell WPF pickers (Cocoa on macOS, Zenity/KDialog on Linux) with full UTF-8 Unicode support.
- **Comprehensive Context Menu ([`menu.conf`](menu.conf))**: Right-click access to audio/sub tracks, Night Mode normalization, speed controls, and video filters.

### Automated Notifications & Boundaries
- **Collision-Free Pause Notification ([`scripts/pause_notify.lua`](scripts/pause_notify.lua))**: Displays a top-left badge (`Paused at hr:min:sec / total time`) that dynamically shifts down when other OSD messages appear, automatically suppressing during stats (<kbd>i</kbd>) and console (<kbd>`</kbd>).
- **Graceful EOF Auto-Exit ([`scripts/auto_exit_eof.lua`](scripts/auto_exit_eof.lua))**: Pauses on the last frame for 4s with a 2s countdown before exit; aborts instantly on user input.
- **Anti-Spam Audio & Subtitle Engine ([`scripts/cycle_audio.lua`](scripts/cycle_audio.lua))**: Debounced 30ms track cycler and intelligent subtitle toggle (`j`/`J`) with track memory and English fallback, preventing audio pops, video freezes, and race conditions.

---

## Repository Architecture

```plaintext
biraj-mpv-conf/
├── mpv.conf                  # Core configuration (renderer, cache, audio, profiles)
├── input.conf                # Custom keybindings and script bindings
├── menu.conf                 # Right-click context menu structure
├── yt-dlp.conf               # Streaming network retries and format selectors
├── yt-cookies.txt            # Netscape-format cookies template for authenticated streams
├── Fetch_And_Update_Biraj_MPV_Config_From_Latest_GitHub_Commit.bat # Interactive updater
├── Win_Set_MPV_As_Default_Video_Player.bat # One-click default video player association (81 formats)
├── Browser-Play-in-MPV/      # Chromium browser companion extension (Manifest V3 + Native Host)
├── Stremio-Play-in-MPV/      # Stremio desktop player integration scripts
├── Windows-Context-Menu/     # Windows File Explorer context menu registry installers
├── fonts/                    # Fluent vector icons (modernz-icons.ttf)
├── scripts/                  # Performance, download, sorting, and interface Lua scripts
├── script-opts/              # Script configuration profiles
├── utils/                    # Ultra HDR gain-map & EXIF metadata helper (process_capture.py)
├── docs/                     # Interactive web portal (GitHub Pages)
├── biraj-mpv-key-binding.pdf # 1-page visual shortcuts cheatsheet (XeLaTeX)
├── biraj-mpv-guide.pdf       # Comprehensive reference guide (XeLaTeX)
├── CONTRIBUTING.md           # Contribution workflow & local verification guidelines
├── SECURITY.md               # Security policy and vulnerability disclosure
├── .github/                  # Issue templates, PR template & GitHub Actions workflows
└── LICENSE                   # Apache 2.0 Open Source License
```

---

## Keyboard & Mouse Shortcuts

> [!TIP]
> Download the printable **[1-Page Keyboard & Mouse Shortcuts PDF](biraj-mpv-key-binding.pdf)** or view the complete manual in **[biraj-mpv-guide.pdf](biraj-mpv-guide.pdf)**.

<div align="center">

[![Keyboard & Mouse Shortcuts Cheat Sheet](docs/assets/keybindings-chart.jpg)](docs/assets/keybindings-chart.jpg)

</div>

### Essential Shortcuts

| Category | Shortcut | Action |
| :--- | :--- | :--- |
| **Playback** | <kbd>Space</kbd> | Toggle Play / Pause |
| | <kbd>→</kbd> / <kbd>←</kbd> | Exact seek forward / backward **6 seconds** |
| | <kbd>Media Next</kbd> / <kbd>Prev</kbd> (or <kbd>n</kbd> / <kbd>p</kbd>) | Next / Previous playlist episode |
| | <kbd>k</kbd> / <kbd>Shift</kbd> + <kbd>k</kbd> (<kbd>K</kbd>) | Open playlist menu / Sort playlist naturally |
| **Audio** | <kbd>b</kbd> / <kbd>Shift</kbd> + <kbd>b</kbd> (<kbd>B</kbd>) | Cycle audio tracks forward / backward *(VLC & MPV standard)* |
| | <kbd>y</kbd> / <kbd>Shift</kbd> + <kbd>n</kbd> (<kbd>N</kbd>) | **Toggle Night Mode Dialogue Clarity & Normalization** |
| | <kbd>↑</kbd> / <kbd>↓</kbd> (or Scroll Wheel) | Volume up / down (±5%) |
| | <kbd>Ctrl</kbd> + <kbd>a</kbd> | Open Native File Dialog to add Audio track |
| **Subtitles** | <kbd>v</kbd> / <kbd>Shift</kbd> + <kbd>v</kbd> (<kbd>V</kbd>) | Cycle subtitle tracks forward / backward *(includes Off/None)* |
| | <kbd>z</kbd> / <kbd>Shift</kbd> + <kbd>z</kbd> (<kbd>Z</kbd>) | Adjust Subtitle delay (&minus;100ms / +100ms) |
| | <kbd>r</kbd> / <kbd>t</kbd> | Shift subtitle vertical position up / down |
| | <kbd>Alt</kbd> + <kbd>s</kbd> | Open Native File Dialog to add Subtitle track |
| **Video & UI** | <kbd>f</kbd> / Double Click | Toggle Fullscreen |
| | <kbd>Right Click</kbd> / <kbd>g</kbd> <kbd>m</kbd> | Open Context Menu |
| | <kbd>l</kbd> | Toggle Dynamic Format Badge (DV / HDR10+ / HDR / SDR) |
| | <kbd>Ctrl</kbd> + <kbd>y</kbd> | Cycle Streaming Quality (*720p &rarr; 1080p &rarr; 1440p &rarr; Best*) |
| | <kbd>g</kbd> | Toggle Debanding filter |
| | <kbd>i</kbd> | Toggle Real-Time Performance & Dropped Frame Statistics |
| | <kbd>s</kbd> | **Capture Video Frame with Subtitles** (Universal Ultra HDR / ISO 21496-1 JPEG with EXIF metadata) |
| | <kbd>Shift</kbd> + <kbd>s</kbd> (<kbd>S</kbd>) | **Capture Clean Video Frame without Subtitles** (Direct decoded stream capture vs desktop `PrtScr`) |
| | <kbd>Ctrl</kbd> + <kbd>s</kbd> | **Capture Frame with Window & OSD UI** (Captures player interface and seekbar) |
| | <kbd>Ctrl</kbd> + <kbd>o</kbd> | Open Native File Dialog to load Media file(s) |

---

## HDR & Dolby Vision Playback

1. **SDR Displays**: HDR10 and Dolby Vision (Profiles 5 & 8.1) video streams are dynamically tone-mapped into the standard sRGB/BT.709 gamut with automatic peak brightness calculation (`hdr-compute-peak=auto`), preventing washed-out colors.
2. **Native HDR Displays**: `target-colorspace-hint=auto` signals Windows Display Subsystem to pass wide-gamut BT.2020 metadata directly to your HDR monitor or TV.

### Reference Benchmark Hardware
All configurations, tone-mapping curves, and real-time playback benchmarks were profiled on this reference system:

| Component | Hardware Specification |
| :--- | :--- |
| **CPU** | Intel Core i5-10300H @ 2.50GHz (4 Cores / 8 Threads, 4.50GHz Turbo) |
| **GPU** | NVIDIA GeForce GTX 1650 Ti (4GB GDDR6 VRAM) |
| **RAM & OS** | 16 GB DDR4 &bull; Windows 10 Home 64-bit |
| **Storage & MPV** | PCIe NVMe SSD &bull; [zhongfly git builds](https://github.com/zhongfly/mpv-winbuild/releases) (`gpu-next`, `libplacebo`, Vulkan/D3D11) |

> [!NOTE]
> The format badge overlay reflects the **color metadata of the incoming video file**, confirming active tone-mapping on SDR displays.

---

## Engineering Metrics & Benchmarks

Measured architectural budgets and verified runtime behavior across the suite:

| Subsystem | Verified Metric / Behavior | Source |
| :--- | :--- | :--- |
| **Playback Pipeline** | `0` dropped frames (`23.976 fps`) on 1080p SDR &amp; 4K HDR reference clips | [`mpv.conf`](mpv.conf) |
| **Zero-Wear RAM Cache** | `150 MiB` local / `450 MiB` network forward buffer (`50 MiB` / `150 MiB` back-buffer), `0` SSD cache writes | [`mpv.conf`](mpv.conf) |
| **Stream Downloader** | `0.25s` progress poll, single-stream `--no-playlist`, `unknown_video>mkv` remux, `0` orphan processes on exit | [`download_manager.lua`](scripts/download_manager.lua) |
| **Ultra HDR Captures** | ≈95% file-size reduction (≈1.8 MB ISO 21496-1 JPEG vs 41 MB PNG) with zero GPS EXIF | [`screenshot_metadata.lua`](scripts/screenshot_metadata.lua) |
| **Browser Extension IPC** | ≈0.12s desktop / ≈0.18s laptop cold handoff over `stdin`/`stdout` pipes (`0 MB` idle worker RAM) | [`Browser-Play-in-MPV/`](Browser-Play-in-MPV/) |
| **Track Cycling & Enqueueing** | `30ms` audio/subtitle debounce; `81` Windows video formats registered in `HKCU` (no admin required) | [`cycle_audio.lua`](scripts/cycle_audio.lua) |

---

## Direct Frame Capture vs Desktop PrintScreen (`PrtScr`)

Capturing a frame in MPV using <kbd>s</kbd>, <kbd>S</kbd>, or <kbd>Ctrl</kbd> + <kbd>s</kbd> differs fundamentally from capturing your screen with the Windows **PrintScreen (`PrtScr`)** key or Snipping Tool:

| Capability | Windows PrintScreen (`PrtScr`) / Snipping Tool | MPV Direct Frame Capture (<kbd>s</kbd> / <kbd>S</kbd> / <kbd>Ctrl+s</kbd>) |
| :--- | :--- | :--- |
| **Capture Source** | Desktop window framebuffer / screen surface | **Direct decoded video stream pipeline** (lossless) |
| **Resolution** | Clamped to desktop resolution & Windows DPI scaling | **Bit-perfect native video resolution** (e.g. 4K 3840&times;2160, 8K) |
| **Color Fidelity** | 8-bit desktop color | **Perceptually lossless high-precision JPEG** (≈1.8 MB vs 41 MB PNG) |
| **HDR Dynamic Range** | Tone-mapped and clipped to SDR desktop limits | **Universal ISO 21496-1 / Ultra HDR Gain Map** (Accurate SDR base + native HDR boost) |
| **Embedded Metadata** | None (standard blank bitmap) | **Camera Make/Model (e.g. "Apple iPhone 13"), DateTime, Timecode (GPS strictly excluded)** |
| **Cross-Platform Compatibility** | SDR only | **100% universal**: non-washed-out in Windows Photos / WhatsApp, full HDR badge & glow in Apple Photos & Google Photos |
| **Subtitle Independence** | Always burns whatever text is on screen | **Selective (<kbd>s</kbd> with subtitles, <kbd>S</kbd> clean frame)** |

---

## Smart Automation Profiles

Conditional profiles automatically adapt playback based on media state:

```mermaid
graph TD
    A[Open Media in mpv] --> B{Media Type / State}
    B -->|Playing Video| C[Profile: Video<br/>Enables Windows Taskbar Progress]
    B -->|Opening Image| D[Profile: Image<br/>Cursor Zoom, Aspect Ignore, Infinite Display]
    B -->|Online Stream HTTP/YTDL| E[Profile: protocol.http / https / ytdl<br/>450 MiB Network Cache + 16s Readahead]
    B -->|Pinned On Top & Windowed| F[Profile: Window-PiP<br/>Borderless, 1.8x Scaled OSC, Progress Bar]
```

---

## Customization, Custom Paths & Cache Policy

### All User-Customizable Paths in One Place

Change personal folders strictly inside these exact configuration keys:

| Purpose | File | Option Key | Default Value | Quote Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Screenshots Folder** | [`mpv.conf`](mpv.conf) | `screenshot-directory` | `~/Pictures/MPV-Screenshots` | **Use `"..."`** when path contains spaces (`"E:/Screen Recording/MPV-Screenshots"`) |
| **Stream Downloads Folder** | [`script-opts/modernz.conf`](script-opts/modernz.conf) | `download_path` | `~/Downloads/MPV-Downloads` | **Never quote** (`download_path=C:/Users/biraj/Desktop`) |
| **YouTube Cookies File** | [`yt-dlp.conf`](yt-dlp.conf) | `--cookies` | `"%APPDATA%\mpv\yt-cookies.txt"` | **Use `"..."`** around CLI paths (`"E:\Folder\yt-cookies.txt"`) |
| **Local Subtitle Folders** | [`mpv.conf`](mpv.conf) | `sub-file-paths` | `sub;subs;subtitles;srt;ass;vtt;Sub;Subs;Subtitles` | Semicolon-separated folder names (**no quotes**) |

> [!IMPORTANT]
> **Critical Quoting Difference (`mpv.conf` / `yt-dlp.conf` vs `script-opts/*.conf`):**
> - In **`mpv.conf` & `yt-dlp.conf`**: `mpv`'s core parser and `yt-dlp` strip surrounding double quotes (`"..."`), so wrap paths with spaces in double quotes (example: `screenshot-directory="E:/Screen Recording/MPV-Screenshots"`).
> - In **`script-opts/*.conf`** (such as [`script-opts/modernz.conf`](script-opts/modernz.conf)): Lua's `mp.options` reader takes everything after `=` **literally** and does **not** strip quotes, even for paths with spaces. Writing `download_path="C:/Users/biraj/Desktop"` embeds literal `"` characters into the directory name and breaks downloads. Always write unquoted values with forward slashes (`/`) or native backslashes (example: `download_path=C:/Users/biraj/Desktop`).

> [!NOTE]
> **Cache Policy — Only Modify Cache Settings If You Know What You Are Doing:**
> All `cache*`, `demuxer-cache-dir`, `gpu-shader-cache-dir`, `icc-cache-dir`, `watch-later-directory`, `thumbfast`, and `~~cache/` options are pre-tuned and self-managed. Keep them as-is unless you specifically know what you are changing (for example, adjusting RAM buffer limits in `mpv.conf` `[protocol.https]` for 24GB+ RAM machines).
> - **How Cache Is Handled:** [`mpv.conf`](mpv.conf) streams media strictly in system RAM (`cache-on-disk=no`, `150MiB`/`50MiB` local and `450MiB`/`150MiB` network `protocol.https` buffers) so zero large media buffers hit your SSD. Meanwhile, [`scripts/cache_manager.lua`](scripts/cache_manager.lua) automatically initializes and isolates persistent helper subdirectories inside `~~cache/` (`%LOCALAPPDATA%\mpv\cache\` on Windows: `shaders/`, `icc/`, `watch_later/`, `thumbnails/`, `demuxer/`, `downloads/`), tracks completed downloads in a bounded `200`-entry `~~cache/downloads/history.json` registry, isolates active jobs per PID under `downloads/jobs/`, and purges stale orphaned temp files older than `30` minutes (`1800s`).
> - Blindly altering cache paths or flags can introduce SSD wear, shader/ICC cache misses, lost resume positions, broken seekbar thumbnails, or broken duplicate-download detection.

### General Playback & Capture Tweaks

Other common preferences in [`mpv.conf`](mpv.conf):

```ini
# Hardware Decoding: auto-safe (default), d3d11va, nvdec, vaapi, or videotoolbox
hwdec=auto-safe

# Preferred Audio and Subtitle Languages (comma separated priority)
alang=hi,en,ja
slang=en,enm

# Subtitle Styling
sub-font-size=51
sub-color="#FFFFFF"
sub-border-size=1.8
sub-border-color="#000000"

# Frame Capture (Universal Ultra HDR JPEG with ISO 21496-1 Gain Map & EXIF)
# Wrap screenshot-directory in double quotes ("...") if your custom path contains spaces
screenshot-directory=~/Pictures/MPV-Screenshots
screenshot-format=jpg
screenshot-jpeg-quality=100
screenshot-high-bit-depth=no
screenshot-tag-colorspace=no
```

---

## Credits & Acknowledgements

### Author & Maintainer
- **[Biraj Sarkar](https://github.com/Biraj2004)** ([@Biraj2004](https://github.com/Biraj2004)):
  - Creator and maintainer of **`biraj-mpv-conf`**.
  - **`download_manager.lua` & `modernz.lua` UI Enhancements**: Decoupled single-stream `yt-dlp` download engine with live white circular progress arc UI, disk-verified reopen deduplication, persistence across minimize/file-switch, clean shutdown process-tree termination and `.part` cleanup, non-clickable OSC filename/title display, opaque tooltip pills, and `25%` fullscreen window-control hover highlights.
  - **`cycle_audio.lua`**: Anti-spam debounced audio & subtitle track cycler and intelligent display toggle with track memory, English auto-detection, and instant OSD.
  - **`sort_playlist.lua`**: Natural alphanumeric ascending playlist sorting engine with non-video clutter filtering.
  - **`screenshot_metadata.lua` & `utils/process_capture.py`**: Automated background Ultra HDR (ISO 21496-1) & metadata injection engine. Encodes an embedded HDR Gain Map (`hdrgm:Version="1.0"`, MPF APP2) and injects camera EXIF tags (Make, Model, DateTime) into frame captures (GPS is strictly excluded to preserve privacy). Delivers 100% accurate, non-washed-out rendering on SDR screens (Windows Photos, WhatsApp), full dynamic range on HDR screens (Apple Photos, Google Photos), and ≈95% smaller file sizes (≈1.8 MB vs 41 MB) without dropping playback frames.
  - **`hdr_badge.lua`**, **`resume_indicator.lua`**, & **`pause_notify.lua`**: Dynamic format badge overlay, on-screen resume notifications, and collision-free OSD pause alerts with native bare-metal opening speed.
  - **`auto_exit_eof.lua`**: Graceful 4s end-of-media auto-exit with 2s OSD countdown and instant seek abort.
  - **`single_instance.lua`**: Win32 FFI zero-CPU sleep implementation for multi-file enqueueing.
  - **`Win_Set_MPV_As_Default_Video_Player.bat`**: User-mode Windows default video player association suite configuring 81 video-only formats with TypeScript conflict avoidance, shell icon cache flushing, and multi-location auto-detection.
  - **Integrations & Documentation**: [Play in MPV Extension](https://biraj2004.github.io/biraj-mpv-conf/extension.html), [Stremio Desktop Hooks](Stremio-Play-in-MPV/), [Windows Context Menu](Windows-Context-Menu/), and interactive documentation portal.

### Upstream Open-Source Projects
- **[mpv](https://mpv.io/)** ([mpv-player/mpv](https://github.com/mpv-player/mpv)): The core open-source media player.
- **[mpv-winbuild](https://github.com/zhongfly/mpv-winbuild/releases)** by [zhongfly](https://github.com/zhongfly): Windows builds with `gpu-next`, `libplacebo`, and Vulkan/D3D11.
- **[ModernZ](https://github.com/Samillion/ModernZ)** by [Samillion](https://github.com/Samillion): Modern Fluent & Material On-Screen Controller.
- **[thumbfast](https://github.com/po5/thumbfast)** by [po5](https://github.com/po5): High-performance seekbar thumbnail generator.
- **[play-in-mpv](https://github.com/baldomo/play-in-mpv)** by [Francisco Becheli](https://github.com/baldomo): Original concept and inspiration for browser-to-mpv Native Messaging integration.
- **[pause_indicator_lite](https://github.com/Samillion/ModernZ/tree/main/extras/pause-indicator-lite)** & **[open-file](https://github.com/Samillion/ModernZ/tree/main/extras/open-file)** by [Samillion](https://github.com/Samillion) (fork of [rossy](https://github.com/rossy)): Pause feedback & native Windows file dialog integration.
- **[yt-dlp](https://github.com/yt-dlp/yt-dlp)**: Audio/video streaming extraction engine.
- **[FFmpeg](https://ffmpeg.org/)** & **[libplacebo](https://code.videolan.org/videolan/libplacebo)**: Video decoding, debanding, and color tone-mapping engines.

---

## Privacy, Security & Offline Guarantee

`biraj-mpv-conf` is engineered strictly with an **offline-first, zero-telemetry, and privacy-preserving** architecture:

- **100% Native & Local Execution**: All configuration profiles, Lua scripts, and post-processing tools execute strictly on your local machine. No external servers or background daemons are ever contacted.
- **Zero Data Collection, Storage, or Transmission**: The suite does not record, log, or transmit your watch history, file paths, or system information. Absolutely no analytics or tracking data is sent anywhere.
- **Privacy-Safe Frame Captures**: Video frame captures extract technical playback properties directly from the active local media container. **All GPS location tags and coordinates are strictly stripped and excluded** to prevent accidental exposure of your physical location.
- **Fully Open-Source & Auditable**: Every single line of code across all `.lua`, `.py`, and `.conf` files is plain-text, transparent, and completely free of proprietary or obfuscated binaries.

For our complete security considerations and vulnerability reporting guidelines, please review our official [**SECURITY.md**](SECURITY.md) policy. To contribute code or report bugs, see [**CONTRIBUTING.md**](CONTRIBUTING.md).

---

## License

This project is licensed under the **Apache License 2.0** — see the [LICENSE](LICENSE) file for details.
