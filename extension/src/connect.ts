// Runs on the Bench Board site only. If the helper has no code yet, the signed-in site hands it one.
// The code lasts a year, so this normally happens once. The student does nothing.
async function hello() {
  const { server, code } = await chrome.storage.local.get(["server", "code"]);
  const has = server === location.origin && typeof code === "string" && code.length > 0;
  window.postMessage({ source: "bench-board-helper", type: "hello", needsCode: !has }, location.origin);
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
