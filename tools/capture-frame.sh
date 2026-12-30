#!/bin/bash
set -euo pipefail

# 'ready' waits for the car in real time and prints frame timings. CAPTURE_DIST selects another dist directory.
output=${1:?usage: capture-frame.sh output.png 'query' [virtual-ms|ready]}
project="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
exec /usr/bin/python3 - "$project" "$output" "${2:-}" "${3:-9000}" <<'PY'
from pathlib import Path
import fcntl
import os
import shutil
import subprocess
import sys
import tempfile

project, output, query, virtual_ms = sys.argv[1:]
cache = Path.home() / "Library/Caches/game-dev-renderer"
renderer = cache / "chrome-headless-shell-mac-arm64/chrome-headless-shell"
if not renderer.is_file():
    sys.exit(f"Standalone headless renderer unavailable at {renderer}")

dist = Path(os.environ.get("CAPTURE_DIST") or Path(project) / "dist").resolve()
if not (dist / "index.html").is_file():
    sys.exit(f"No index.html in {dist}")
url = (dist / "index.html").as_uri()
if query:
    url += f"?{query}"

with (cache / "capture.lock").open("a") as lock:
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        sys.exit("A background game capture is already running.")

    with tempfile.TemporaryDirectory(prefix="slipstream-capture.") as work:
        frame = Path(work) / "frame.png"
        if virtual_ms == "ready":
            node = os.environ.get("NODE", "/Applications/ChatGPT.app/Contents/Resources/cua_node/bin/node")
            status = subprocess.run(
                ["nice", "-n", "10", "timeout", "-k", "5s", "90s", node,
                 f"{project}/tools/capture-ready.mjs", str(renderer), url, f"{work}/profile", str(frame)],
            ).returncode
            # 2 means the car never became ready: keep the frame for diagnosis, then fail.
            if status not in (0, 2):
                sys.exit(status)
        else:
            status = 0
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
    sys.exit(status)
PY
