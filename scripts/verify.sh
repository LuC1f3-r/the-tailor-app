#!/usr/bin/env bash
# Headless browser verification for the Darzi app.
#
# No Playwright locally, and the gstack `browse` binary exits 137 (unsigned arm64),
# so we drive the app with headless Chrome. `harness.html` (repo root, dev-only) loads
# the app in an iframe, exercises the UI, asserts on the DOM + the app's real data layer
# (window.__api), and POSTs PASS/FAIL lines back to a tiny local capture server.
#
# Usage:
#   npx vite --port 5173        # in another terminal
#   scripts/verify.sh
#
# Exits non-zero if any check fails.
set -uo pipefail

URL="${1:-http://localhost:5173}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT="/tmp/harness-result.txt"
CAPTURE="/tmp/darzi-capture.py"
PROFILE="/tmp/darzi-chrome-profile"
CHROME_LOG="/tmp/darzi-chrome.log"

if ! curl -sf -o /dev/null "$URL/"; then
  echo "Vite dev server not reachable at $URL — start it with: npx vite --port 5173" >&2
  exit 2
fi
if [ ! -x "$CHROME" ]; then
  echo "Google Chrome not found at: $CHROME" >&2
  exit 2
fi

cat > "$CAPTURE" <<'PY'
from http.server import BaseHTTPRequestHandler, HTTPServer


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        open("/tmp/harness-result.txt", "wb").write(self.rfile.read(n))
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"ok")

    def log_message(self, *args):
        pass


HTTPServer(("127.0.0.1", 9999), Handler).serve_forever()
PY

rm -f "$OUT"
rm -rf "$PROFILE"
python3 "$CAPTURE" >/dev/null 2>&1 &
SERVER=$!
sleep 1

"$CHROME" --headless=new --disable-gpu --no-sandbox --remote-debugging-port=9223 \
  --user-data-dir="$PROFILE" "$URL/harness.html" >"$CHROME_LOG" 2>&1 &
CPID=$!

# Real time (no --virtual-time-budget): virtual time starves React's scheduler and
# produces false negatives.
for _ in $(seq 1 90); do
  [ -s "$OUT" ] && break
  sleep 1
done

kill "$CPID" 2>/dev/null
kill "$SERVER" 2>/dev/null
wait "$CPID" 2>/dev/null
wait "$SERVER" 2>/dev/null

if [ ! -s "$OUT" ]; then
  echo "No results captured — see $CHROME_LOG" >&2
  exit 1
fi

cat "$OUT"
echo
PASS=$(grep -c '^PASS' "$OUT" || true)
FAIL=$(grep -c '^FAIL\|^ERROR' "$OUT" || true)
echo "PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
