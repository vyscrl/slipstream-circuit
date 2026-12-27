#!/bin/bash
set -euo pipefail

output=${1:?usage: capture-frame.sh output.png 'query' [virtual-ms]}
project="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
exec /usr/bin/python3 - "$project" "$output" "${2:-}" "${3:-9000}" <<'PY'
from pathlib import Path
import fcntl
import shutil
import subprocess
import sys
import tempfile

project, output, query, virtual_ms = sys.argv[1:]
cache = Path.home() / "Library/Caches/game-dev-renderer"
renderer = cache / "chrome-headless-shell-mac-arm64/chrome-headless-shell"
if not renderer.is_file():
    sys.exit(f"Standalone headless renderer unavailable at {renderer}")

url = (Path(project) / "dist/index.html").as_uri()
if query:
    url += f"?{query}"

with (cache / "capture.lock").open("a") as lock:
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        sys.exit("A background game capture is already running.")

    with tempfile.TemporaryDirectory(prefix="slipstream-capture.") as work:
        frame = Path(work) / "frame.png"
        subprocess.run(
            [
                "nice", "-n", "10", "timeout", "-k", "5s", "45s", str(renderer),
                f"--user-data-dir={work}/profile", "--enable-gpu", "--use-angle=metal",
                "--ignore-gpu-blocklist", "--mute-audio", "--window-size=1280,720",
                f"--virtual-time-budget={virtual_ms}", "--timeout=15000",
                f"--screenshot={frame}", url,
            ],
            check=True,
        )
        if not frame.is_file() or not frame.stat().st_size:
            sys.exit("The headless renderer did not produce a frame.")
        shutil.move(frame, output)
PY
