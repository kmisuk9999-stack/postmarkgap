#!/bin/bash
set -u
cd /workspace/work/aws-amplify-cancelby
export PATH=/workspace/tools/node24/bin:$PATH
export LD_LIBRARY_PATH=/workspace/.local/chromelibs/usr/lib/x86_64-linux-gnu:/workspace/.local/chromelibs2/usr/lib/x86_64-linux-gnu:/workspace/libs/usr/lib/x86_64-linux-gnu:/workspace/work/revenue-sprint/pwlibs/root/usr/lib/x86_64-linux-gnu

PROFILE=$(mktemp -d /tmp/pmg-chrome.XXXXXX)

npx vite preview --port 4173 --host 127.0.0.1 > /tmp/pmg-preview.log 2>&1 &
PREVIEW_PID=$!
for i in $(seq 1 30); do
  curl -s -o /dev/null http://127.0.0.1:4173/ && break
  sleep 0.3
done

/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell \
  --no-sandbox --disable-gpu --remote-debugging-port=9222 --remote-allow-origins='*' \
  --user-data-dir="$PROFILE" about:blank > /tmp/pmg-chrome.log 2>&1 &
CHROME_PID=$!
for i in $(seq 1 40); do
  curl -s -m 1 http://127.0.0.1:9222/json/version > /dev/null && break
  sleep 0.3
done
curl -s -m 3 http://127.0.0.1:9222/json/version | head -2

node scripts/verify-headless.mjs http://127.0.0.1:4173 .verify > /tmp/pmg-verify.json 2>/tmp/pmg-verify.err
STATUS=$?
echo "verify exit=$STATUS"
node scripts/verify-interact.mjs http://127.0.0.1:4173 > /tmp/pmg-interact.json 2>/tmp/pmg-interact.err
ISTATUS=$?
echo "interact exit=$ISTATUS"
cat /tmp/pmg-interact.err | tail -3
kill $CHROME_PID $PREVIEW_PID 2>/dev/null
wait 2>/dev/null
rm -rf "$PROFILE"
if [ $STATUS -ne 0 ]; then exit $STATUS; fi
exit $ISTATUS
