// Runs in the background. Job pages ask it whether the student approved this job; only it may call the app.
import { api } from "./api";

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === "pending" && typeof msg.url === "string") {
    api("pending", { url: msg.url })
      .then(reply)
      .catch((e: Error & { status?: number }) => reply({ fill: false, expired: e.status === 401 }));
    return true; // the answer comes later
  }
  if (msg?.type === "connect" && typeof msg.server === "string" && typeof msg.code === "string") {
    chrome.storage.local.set({ server: msg.server, code: msg.code, connectedAt: Date.now() }).then(() => reply({ ok: true }));
    return true;
  }
});
