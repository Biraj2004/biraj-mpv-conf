<div align="center">

<p align="center">
  <a href="https://biraj2004.github.io/biraj-mpv-conf/">
    <img src="docs/favicon-192.png" alt="biraj-mpv-conf Logo" width="76" height="76">
  </a>
</p>

# Contributing to biraj-mpv-conf

**Guidelines for submitting bug reports, Lua script improvements, and documentation updates.**

[![Repository](https://img.shields.io/badge/GitHub-biraj--mpv--conf-18181b?style=for-the-badge&logo=github)](https://github.com/Biraj2004/biraj-mpv-conf)
[![Live Docs](https://img.shields.io/badge/Docs-Live%20Portal-f59e0b?style=for-the-badge)](https://biraj2004.github.io/biraj-mpv-conf/)
[![License](https://img.shields.io/badge/License-Apache_2.0-blueviolet?style=for-the-badge)](LICENSE)

</div>

---

## Development Setup

1. Fork and clone the repository:
   ```powershell
   git clone https://github.com/Biraj2004/biraj-mpv-conf.git
   cd biraj-mpv-conf
   ```
2. Test changes safely against a sandboxed `mpv` config directory before copying to your live profile:
   ```powershell
   mpv --config-dir="." "path\to\test-video.mkv"
   ```
3. To rebuild the Tailwind CSS v4 documentation stylesheet after editing `docs/*.html` or `src-web/styles/main.css`:
   ```powershell
   npm install
   npm run build:css
   ```

## Pull Request Checklist

- **Focused Lua modules:** Keep separate concerns isolated (for example `download_manager.lua` communicates with `modernz.lua` via `user-data/download_manager/state` without blocking playback).
- **Zero idle overhead:** Avoid unconditional background timers or spin-loops during normal media playback.
- **Documentation & screenshots:** Update relevant options in `README.md`, `script-opts/*.conf`, or `docs/` when changing user-facing shortcuts or behavior.
- **Privacy guarantee:** Never introduce telemetry, external reporting endpoints, or GPS EXIF retention in capture scripts (`SECURITY.md`).

## Security Reports

Please do not disclose security issues in public issues. Follow [SECURITY.md](SECURITY.md) for private reporting via GitHub Security Advisories.
