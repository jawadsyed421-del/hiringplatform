// Runs in the background. Job pages ask it whether the student approved this job; only it may call the app.
import { api } from "./api";

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === "pending" && typeof msg.url === "string") {
    api("pending", { url: msg.url })
      .then(reply)
      .catch(async (e: Error & { status?: number }) => {
        // The code was replaced or removed: forget it, so the Bench Board site hands over a new one on the next visit.
        if (e.status === 401) await chrome.storage.local.remove(["code"]);
        reply({ fill: false, expired: e.status === 401 });
      });
    return true; // the answer comes later
  }
  if (msg?.type === "submitted" && typeof msg.url === "string") {
    // The company page said the application went through: log it, then go back to Bench Board for the next job.
    (async () => {
      const { candidates } = await api("candidates");
      const { id } = await api("apply", { candidateId: candidates[0].id, url: msg.url, title: String(msg.title ?? "").slice(0, 300) });
      const { server } = await chrome.storage.local.get("server");
      await new Promise((r) => setTimeout(r, 3500));
      if (_sender.tab?.id) await chrome.tabs.update(_sender.tab.id, { url: `${server}/applications?applied=${encodeURIComponent(id)}&next=1` });
      reply({ ok: true });
    })().catch(() => reply({ ok: false }));
    return true;
  }
  if (msg?.type === "connect" && typeof msg.server === "string" && typeof msg.code === "string") {
    chrome.storage.local.set({ server: msg.server, code: msg.code }).then(() => reply({ ok: true }));
    return true;
  }
});
