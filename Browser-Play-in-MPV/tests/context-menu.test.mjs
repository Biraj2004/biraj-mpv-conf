import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const worker = readFileSync(new URL("../extension/background/service_worker.js", import.meta.url), "utf8");

function loadWorker({ now = 1000, nativeResponse = { success: true }, lastError = null } = {}) {
  const listeners = {};
  const sent = [];
  const createdMenus = [];
  const notifications = [];
  const consoleErrors = [];
  let currentTime = now;
  const event = (name) => ({ addListener: (handler) => { listeners[name] = handler; } });
  const chrome = {
    action: { onClicked: event("action") },
    contextMenus: {
      onClicked: event("menu"),
      removeAll: (cb) => cb(),
      create: (opts) => createdMenus.push(opts),
    },
    notifications: { create: (opts) => notifications.push(opts) },
    runtime: {
      onInstalled: event("install"), onStartup: event("startup"), onMessage: event("message"),
      get lastError() { return lastError; },
      sendNativeMessage: (host, payload, callback) => {
        sent.push({ host, ...payload });
        callback(lastError ? undefined : nativeResponse);
      },
    },
  };
  const DateMock = Object.assign(function (...args) { return new Date(...args); }, Date, {
    now: () => currentTime,
  });
  const consoleMock = {
    error: (...args) => consoleErrors.push(args.join(" ")),
  };
  runInNewContext(worker, { chrome, URL, Date: DateMock, console: consoleMock });
  return {
    listeners,
    sent,
    createdMenus,
    notifications,
    consoleErrors,
    setNow: (ms) => { currentTime = ms; },
  };
}

const menuItemId = "biraj-open-link-in-mpv";
const signedUrl = "https://media.example/video.mkv?token=a%20b~c&sig=%2F%2B&ref=signature&item=1&item=2";

test("context menu setup registers all expected contexts on install and startup", () => {
  const { listeners, createdMenus } = loadWorker();
  listeners.install();
  listeners.startup();
  assert.equal(createdMenus.length, 2);
  assert.deepEqual(structuredClone(createdMenus[0]), {
    id: menuItemId,
    title: "Play in MPV",
    contexts: ["page", "link", "selection", "video", "audio"],
  });
});

test("context menu forwards direct link, selected URL and media queries verbatim", () => {
  for (const field of ["linkUrl", "selectionText", "srcUrl"]) {
    const { listeners, sent } = loadWorker();
    listeners.menu({ menuItemId, [field]: signedUrl, pageUrl: "https://nuvio.example/" });
    listeners.menu({ menuItemId, [field]: signedUrl });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, signedUrl);
    assert.equal(sent[0].host, "com.biraj.mpv_launcher");
  }
});

test("context menu handles quoted selection, bare domains, magnet links, and blob src fallback", () => {
  const { listeners, sent, setNow } = loadWorker();
  listeners.menu({ menuItemId, selectionText: `  "${signedUrl}"  ` });
  setNow(2000);
  listeners.menu({ menuItemId, selectionText: "example.com/watch?token=a%20b&ref=sig" });
  setNow(3000);
  listeners.menu({ menuItemId, linkUrl: "magnet:?xt=urn:btih:abcdef123456&dn=Movie" });
  setNow(4000);
  listeners.menu({ menuItemId, srcUrl: "blob:https://player.example/123", pageUrl: "https://example.com/v?utm_source=x" }, { title: "Fallback" });

  assert.deepEqual(sent.map(({ url, title }) => [url, title]), [
    [signedUrl, ""],
    ["https://example.com/watch?token=a%20b&ref=sig", ""],
    ["magnet:?xt=urn%3Abtih%3Aabcdef123456&dn=Movie", ""],
    ["https://example.com/v", "Fallback"],
  ]);
});

test("existing toolbar and content-script handoffs retain their behavior", () => {
  const { listeners, sent } = loadWorker();
  listeners.action({ url: "https://www.youtube.com/watch?v=example&ref=share", title: "YouTube" });
  listeners.action({ url: "https://example.com/article?utm_medium=social&id=9", title: "Page" });
  listeners.message({ action: "play_in_mpv", url: "https://media.example/stremio.mp4", time: 42.7, title: "Stremio" }, {}, () => {});
  listeners.message({ action: "play_in_mpv", url: "http://127.0.0.1:11470/stream?ref=local", time: -5, title: "  Local  " }, {}, () => {});
  listeners.menu({ menuItemId, pageUrl: "https://example.com/watch?utm_source=test" });
  assert.deepEqual(sent.map(({ url, time, title }) => [url, time, title]), [
    ["https://www.youtube.com/watch?v=example&ref=share", 0, "YouTube"],
    ["https://example.com/article?id=9", 0, "Page"],
    ["https://media.example/stremio.mp4", 42, "Stremio"],
    ["http://127.0.0.1:11470/stream?ref=local", 0, "Local"],
    ["https://example.com/watch", 0, ""],
  ]);
});

test("unsupported, invalid, and credential-bearing targets are rejected", () => {
  const { listeners, sent } = loadWorker();
  listeners.menu({ menuItemId, linkUrl: "javascript:alert(1)" });
  listeners.menu({ menuItemId, linkUrl: "https://user:secret@media.example/video" });
  const responses = [];
  listeners.message({ action: "play_in_mpv", url: "file:///C:/secret.mkv" }, {}, (res) => responses.push(res));
  assert.equal(sent.length, 0);
  assert.deepEqual(structuredClone(responses), [{ success: false, error: "invalid_url" }]);
});

test("duplicate-click protection debounces identical URLs for 500ms", () => {
  const { listeners, sent, setNow } = loadWorker({ now: 1000 });
  listeners.menu({ menuItemId, linkUrl: signedUrl });
  setNow(1400);
  listeners.menu({ menuItemId, linkUrl: signedUrl });
  setNow(1500);
  listeners.menu({ menuItemId, linkUrl: signedUrl });
  assert.equal(sent.length, 2);
});

test("Nuvio can open a signed stream from its top-level page and receives the native result", () => {
  const sender = { frameId: 0, origin: "https://nuvio-web-enhanced-rho.vercel.app" };
  const request = { action: "nuvio_play_in_mpv", url: signedUrl, time: 27.3, title: "Nuvio" };
  const { listeners, sent } = loadWorker();
  const responses = [];
  const respond = (response) => responses.push(structuredClone(response));
  listeners.message(request, { ...sender, origin: "https://other.example" }, respond);
  listeners.message(request, { ...sender, frameId: 1 }, respond);
  listeners.message({ ...request, url: "magnet:?xt=urn:btih:abcdef" }, sender, respond);
  assert.equal(sent.length, 0);
  assert.equal(listeners.message(request, sender, respond), true);
  assert.deepEqual(sent.map(({ url, time, title }) => [url, time, title]), [[signedUrl, 27, "Nuvio"]]);
  assert.deepEqual(responses, [{ success: false, error: "invalid_url" }, { success: true }]);

  const failed = loadWorker({ nativeResponse: { success: false, error: "mpv_not_found" } });
  failed.listeners.message(request, sender, respond);
  assert.deepEqual(responses.at(-1), { success: false });
});

test("native errors trigger notifications without leaking sensitive details to console", () => {
  const missingHost = loadWorker({ lastError: { message: "Specified native messaging host not found." } });
  missingHost.listeners.menu({ menuItemId, linkUrl: signedUrl });
  assert.equal(missingHost.notifications.length, 1);
  assert.match(missingHost.notifications[0].title, /Setup Required/);

  const missingMpv = loadWorker({ nativeResponse: { success: false, error: "mpv_not_found", detail: signedUrl } });
  missingMpv.listeners.menu({ menuItemId, linkUrl: signedUrl });
  assert.equal(missingMpv.notifications.length, 1);
  assert.match(missingMpv.notifications[0].title, /MPV Not Found/);
  assert.equal(missingMpv.consoleErrors.length, 1);
  assert.equal(missingMpv.consoleErrors[0].includes("token="), false);
  assert.equal(missingMpv.consoleErrors[0].includes("mpv_not_found"), false);
});
