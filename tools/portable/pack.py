"""Assemble a portable site from tracked code, locked npm packages and official Node archives."""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import tarfile
import tempfile
import urllib.request
import zipfile
from pathlib import Path

SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parents[1]
OUTPUT = ROOT / "dist"
NODE = "24.22.3"
# https://nodejs.org/dist/v24.22.3/SHASUMS256.txt
PLATFORMS = {
    "Windows-x64": ("win-x64.zip", "e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f"),
    "Mac-Apple": ("darwin-arm64.tar.gz", "ff6e17d4874b76d272212b908cc020d6e815fba5a6c7eaaa06add725840307fd"),
    "Mac-Intel": ("darwin-x64.tar.gz", "977614af0504c81045e7fd85596dbca0e5f951b96681516dadafedcca8c447f7"),
    "Linux-x64": ("linux-x64.tar.xz", "4f2b175a6d53a5c617a80dba2676238a0688cef28c6da4eba35c7d844e66fcfb"),
}


def digest(path):
    sha = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            sha.update(block)
    return sha.hexdigest()


def write(z, name, data, executable=False):
    entry = zipfile.ZipInfo("Hamomo/" + name, date_time=(2026, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = (0o100755 if executable else 0o100644) << 16
    z.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)


def install(target):
    for manifest in ("package.json", "package-lock.json", "apps/web/package.json",
                     "apps/server/package.json", "packages/shared/package.json"):
        (target / manifest).parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(ROOT / manifest, target / manifest)
    subprocess.run(["npm.cmd" if os.name == "nt" else "npm", "ci", "--omit=dev",
                    "--workspace=@hamomo/server", "--workspace=@hamomo/shared",
                    "--ignore-scripts", "--no-audit", "--no-fund"], cwd=target, check=True)


def browser_notices():
    """Keep licenses for the modules bundled by Vite, including the local font."""
    seen = set()
    pending = [ROOT / "apps/web", ROOT / "packages/shared"]
    while pending:
        package = pending.pop()
        manifest = json.loads((package / "package.json").read_text(encoding="utf-8"))
        for name in sorted(manifest.get("dependencies", {})):
            if name.startswith("@hamomo/") or name in seen:
                continue
            seen.add(name)
            module = ROOT / "node_modules" / name
            pending.append(module)
            licenses = [file for file in sorted(module.iterdir()) if file.is_file() and
                        file.name.lower().startswith(("license", "notice", "copyright"))]
            if not licenses:
                raise ValueError("Missing third-party notice for " + name)
            for file in licenses:
                yield f"notices/{name}/{file.name}", file


def get_archive(folder, platform, fetch):
    kind, expected = PLATFORMS[platform]
    name = f"node-v{NODE}-" + kind
    archive = folder / name
    if fetch and not archive.exists():
        folder.mkdir(exist_ok=True, parents=True)
        url = f"https://nodejs.org/dist/v{NODE}/" + name
        with tempfile.TemporaryDirectory(dir=folder) as temp:
            part = Path(temp) / name
            with urllib.request.urlopen(url, timeout=60) as response, part.open("wb") as stream:
                shutil.copyfileobj(response, stream)
            if digest(part) != expected:
                raise ValueError("Unexpected Node archive: " + name)
            part.replace(archive)
    return archive


def files(base, root):
    for file in sorted((base / root).rglob("*")):
        if file.is_symlink() or not file.is_file():
            continue
        name = file.relative_to(base)
        if any(p.startswith(".") for p in name.parts) or file.suffix in (".pem", ".key", ".sqlite", ".db"):
            continue
        if file.suffix == ".node":
            raise ValueError("Platform-specific npm binary: " + name.as_posix())
        yield name.as_posix(), file


def runtime(z, archive, platform):
    kind, expected = PLATFORMS[platform]
    basename = f"node-v{NODE}-" + kind.split(".")[0]
    if not archive.is_file() or digest(archive) != expected:
        raise ValueError("Missing or unverified Node distribution: " + archive.name)
    if platform.startswith("Windows"):
        with zipfile.ZipFile(archive) as source:
            write(z, "runtime/node.exe", source.read(basename + "/node.exe"), True)
            write(z, "runtime/LICENSE", source.read(basename + "/LICENSE"))
        cmd = (SOURCE / "Hamomo.cmd").read_text().replace("\n", "\r\n")
        write(z, "Hamomo.cmd", cmd.encode())
    else:
        with tarfile.open(archive, "r:*") as source:
            write(z, "runtime/node", source.extractfile(basename + "/bin/node").read(), True)
            write(z, "runtime/LICENSE", source.extractfile(basename + "/LICENSE").read())
        launcher = "Hamomo.command" if platform.startswith("Mac") else "hamomo.sh"
        write(z, launcher, (SOURCE / "Hamomo.command").read_bytes(), True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive_dir", type=Path, help="Official Node v" + NODE + " archives")
    parser.add_argument("--platform", choices=PLATFORMS, action="append")
    parser.add_argument("--fetch", action="store_true", help="Download missing official archives")
    args = parser.parse_args()
    for path in ("apps/server/dist/index.js", "apps/web/dist/index.html", "apps/server/dist/owner/index.html"):
        if not (ROOT / path).is_file():
            parser.error("Run npm run build first")
    OUTPUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT) as staging:
        base = Path(staging)
        install(base)
        content = [
            *files(base, "node_modules"),
            *browser_notices(),
            ("notices/qrcode.react/QR-LICENSE.txt", SOURCE / "QR-LICENSE.txt"),
            *files(ROOT, "apps/web/dist"),
            *files(ROOT, "apps/server/dist"),
            ("apps/server/package.json", ROOT / "apps/server/package.json"),
            ("start.mjs", SOURCE / "start.mjs"),
            ("README.txt", SOURCE / "README.txt"),
        ]
        for platform in args.platform or PLATFORMS:
            name = f"Hamomo-{platform}.zip"
            target = base / name
            with zipfile.ZipFile(target, "w") as z:
                runtime(z, get_archive(args.archive_dir, platform, args.fetch), platform)
                for path, file in content:
                    write(z, path, file.read_bytes(), bool(file.stat().st_mode & 0o111))
            with zipfile.ZipFile(target) as check:
                if check.testzip():
                    raise ValueError("Portable archive failed verification")
            target.replace(OUTPUT / name)
            print(digest(OUTPUT / name), name, flush=True)


if __name__ == "__main__":
    main()
