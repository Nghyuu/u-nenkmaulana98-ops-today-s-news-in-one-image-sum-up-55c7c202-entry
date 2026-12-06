// Screenshot front-page.html to assets/front-page.png via Chrome DevTools Protocol.
// Node 22 only, stdlib only. Usage: node shot.mjs <html-file> <png-out>
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const htmlPath = process.argv[2];
const pngOut = process.argv[3];
if (!htmlPath || !pngOut) {
  console.error("usage: node shot.mjs <html-file> <png-out>");
  process.exit(2);
}

const PORT = 9333;
const WEBGL_SHA = "c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e";
const chrome = spawn(
  "/opt/meta-chromium/chrome",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--allow-file-access-from-files",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--window-size=1024,1024",
    "--hatch-webgl-allowed-domains-file=/tmp/webgl-domains.txt",
    `--hatch-webgl-allowed-domains-sha256=${WEBGL_SHA}`,
    `--remote-debugging-port=${PORT}`,
    "--user-data-dir=/tmp/monday-chrome-profile",
    `file://${htmlPath}`,
  ],
  { stdio: "ignore" }
);

const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

let targets = null;
for (let i = 0; i < 40; i++) {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    if (res.ok) {
      targets = await res.json();
      const page = targets.find((t) => t.type === "page");
      if (page) break;
    }
  } catch {
    // chrome not up yet
  }
  await sleepMs(500);
}
if (!targets) {
  chrome.kill();
  console.error("chrome devtools did not come up");
  process.exit(1);
}
const page = targets.find((t) => t.type === "page");
console.log("target:", page.url);

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});

let nextId = 1;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
};

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: 1024,
  height: 1024,
  deviceScaleFactor: 1,
  mobile: false,
});
await send("Page.navigate", { url: `file://${htmlPath}` });
await sleepMs(2500);
const shot = await send("Page.captureScreenshot", { format: "png" });
writeFileSync(pngOut, Buffer.from(shot.data, "base64"));
console.log("wrote", pngOut);
ws.close();
chrome.kill();
process.exit(0);
