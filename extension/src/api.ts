// Talks to the Bench Board app the helper is connected to.
export async function api(path: string, body?: unknown) {
  const { server, code } = await chrome.storage.local.get(["server", "code"]);
  if (!server || !code) throw Object.assign(new Error("Open Bench Board and sign in, so the helper can connect."), { status: 401 });
  const res = await fetch(`${server}/api/extension/${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${code}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => { throw new Error("Cannot reach Bench Board. Check your internet connection and try again."); });
  const json = await res.json();
  if (!res.ok) throw Object.assign(new Error(json.error), { status: res.status });
  return json;
}
