// Runs on the Bench Board site only. When the student is signed in, the site hands the helper a fresh code.
// No copying and pasting: the student does nothing.
const REFRESH = 4 * 60 * 60 * 1000; // codes last 8 hours; get a new one when half of that has passed

async function hello() {
  const { server, connectedAt } = await chrome.storage.local.get(["server", "connectedAt"]);
  const fresh = server === location.origin && typeof connectedAt === "number" && Date.now() - connectedAt < REFRESH;
  window.postMessage({ source: "bench-board-helper", type: "hello", needsCode: !fresh }, location.origin);
}

window.addEventListener("message", async (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.source !== "bench-board-app") return;
  if (e.data.type === "ping") await hello();
  if (e.data.type === "code" && typeof e.data.code === "string") {
    await chrome.runtime.sendMessage({ type: "connect", server: location.origin, code: e.data.code });
    window.postMessage({ source: "bench-board-helper", type: "connected" }, location.origin);
  }
});
hello();
