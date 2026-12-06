const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const say = (text: string) => { $("status").textContent = text; };
let person = "";

async function api(path: string, body?: unknown) {
  const { server, code } = await chrome.storage.local.get(["server", "code"]);
  const res = await fetch(`${server}/api/extension/${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${code}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => { throw new Error("Cannot reach the app. Start it, then try again."); });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json;
}

type Helper = import("./content").Helper;

async function inject(allFrames: boolean) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // Frames from sites the helper may not touch are skipped by Chrome; the page itself still works.
  await chrome.scripting.executeScript({ target: { tabId: tab!.id!, allFrames }, files: ["content.js"] });
  return tab!.id!;
}

async function readPage(): Promise<Read> {
  const tabId = await inject(false);
  const [r] = await chrome.scripting.executeScript({ target: { tabId }, func: () => (globalThis as unknown as { benchBoard: Helper }).benchBoard.read() });
  return r!.result as Read;
}

/** Fills the page and any application form embedded in it (for example a Greenhouse form on a company site). */
async function fillFrames(data: unknown, resume: unknown) {
  const tabId = await inject(true);
  const out = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: (d, r) => (globalThis as unknown as { benchBoard: Helper }).benchBoard.fill(d as never, r as never),
    args: [data, resume],
  });
  return out.flatMap((f) => (f.result as { label: string; state: string }[] | undefined) ?? []);
}
type Read = { restricted: boolean; title: string; url: string; text: string };

const run = (work: () => Promise<void>) => async () => {
  try { await work(); } catch (e) { say((e as Error).message); }
};

async function load() {
  const { candidates } = await api("candidates");
  const list = $<HTMLSelectElement>("candidate");
  const show = () => {
    const term = $<HTMLInputElement>("search").value.toLowerCase();
    list.replaceChildren(...candidates.filter((c: { name: string }) => c.name.toLowerCase().includes(term))
      .map((c: { id: string; name: string }) => new Option(c.name, c.id)));
  };
  $("search").oninput = show;
  show();
  $("connect").hidden = true;
  $("main").hidden = false;
}

/** New codes look like bb1.<app address>.<code>. A plain code means the app on this computer. */
function readCode(text: string): { server: string; code: string } {
  const parts = text.trim().split(".");
  if (parts[0] !== "bb1" || parts.length !== 3) return { server: "http://localhost:3000", code: text.trim() };
  const server = new URL(atob(parts[1]!.replace(/-/g, "+").replace(/_/g, "/"))).origin;
  return { server, code: parts[2]! };
}

$("save-code").onclick = run(async () => {
  let found: { server: string; code: string };
  try { found = readCode($<HTMLInputElement>("code").value); } catch { throw new Error("That code is not complete. Copy it again from Settings."); }
  const { server, code } = found;
  if (!/^http:\/\/localhost(:\d+)?$/.test(server)) {
    // Chrome asks the person once before the helper may talk to the online app.
    const ok = await chrome.permissions.request({ origins: [`${server}/*`] });
    if (!ok) throw new Error("The helper needs permission to reach your Bench Board site. Click Connect again and choose Allow.");
  }
  await chrome.storage.local.set({ server, code });
  await load();
  say("Connected");
});

$("fill").onclick = run(async () => {
  person = $<HTMLSelectElement>("candidate").value;
  const read = await readPage();
  if (read.restricted) return say("This site does not allow autofill. Fill this form by hand.");
  say("Filling");
  const { data, resume, warning } = await api("fill", { candidateId: person, url: read.url });
  const results = await fillFrames(data, resume);
  $("fields").replaceChildren(...results.map((r) => {
    const li = document.createElement("li");
    li.className = r.state;
    li.textContent = `${r.state === "filled" ? "Filled" : r.state === "check" ? "Check" : "Empty"}: ${r.label}`;
    return li;
  }));
  $("log").hidden = false;
  $<HTMLInputElement>("title").value = read.title;
  say(warning ?? "Form filled. Review it, then click Submit yourself.");
});

$("save").onclick = run(async () => {
  const read = await readPage();
  if (!read.text) return say("Highlight the job description on the page, then click Save this job.");
  say("Saving job");
  const { score } = await api("save", { candidateId: $<HTMLSelectElement>("candidate").value, url: read.url,
    title: $<HTMLInputElement>("title").value || read.title, employer: $<HTMLInputElement>("company").value, description: read.text });
  say(`Job saved. Match score ${score}. Open Jobs in the app to tailor the resume.`);
});

$("log").onclick = run(async () => {
  const read = await readPage();
  await api("apply", { candidateId: person, url: read.url, title: $<HTMLInputElement>("title").value, employer: $<HTMLInputElement>("company").value });
  say("Logged as applied");
});

load().catch(() => { $("connect").hidden = false; });
