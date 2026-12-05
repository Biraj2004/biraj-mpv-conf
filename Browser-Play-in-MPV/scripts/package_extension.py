"""Build the browser extension and Windows native host release ZIP."""

import json
import os
import re
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def main():
    package_root = Path(__file__).resolve().parents[1]
    extension_root = package_root / "extension"
    manifest = json.loads((extension_root / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    if not re.fullmatch(r"(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){2}", version):
        raise ValueError(f"Invalid extension version: {version}")

    extension_paths = {
        "manifest.json",
        manifest["background"]["service_worker"],
        *manifest["icons"].values(),
        *manifest["action"]["default_icon"].values(),
    }
    for script in manifest["content_scripts"]:
        extension_paths.update(script.get("js", []))
        extension_paths.update(script.get("css", []))

    files = {f"extension/{path}": extension_root / path for path in extension_paths}
    for name in (
        "Install_Native_Host.bat",
        "mpv_launcher.py",
        "mpv_launcher_host.template.json",
    ):
        path = f"mpv_native_host/{name}"
        files[path] = package_root / path
    files["README.md"] = package_root / "README.md"
    files["LICENSE"] = package_root.parent / "LICENSE"

    out_dir = Path(sys.argv[1])
    out_dir.mkdir(parents=True, exist_ok=True)
    archive = out_dir / f"play-in-mpv-v{version}.zip"
    with ZipFile(archive, "w") as output:
        for name, source in sorted(files.items()):
            entry = ZipInfo(name)
            entry.external_attr = 0o100644 << 16
            output.writestr(entry, source.read_bytes(), ZIP_DEFLATED)

    if github_output := os.getenv("GITHUB_OUTPUT"):
        with open(github_output, "a", encoding="utf-8") as output:
            output.write(f"version={version}\n")
    print(archive)


if __name__ == "__main__":
    main()
