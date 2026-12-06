import { api } from "./api";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const say = (text: string) => { $("status").textContent = text; };
let me: { id: string; name: string } | null = null;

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

/** Each student's code belongs to them alone, so the helper always fills for that one person. */
async function load() {
  const { candidates } = await api("candidates");
  me = candidates[0] ?? null;
  if (!me) throw new Error("Finish your profile in Bench Board first.");
  $("who").textContent = `Signed in as ${me.name}`;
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
  await chrome.storage.local.set({ server, code, connectedAt: Date.now() });
  await load();
  say("Connected");
});

$("fill").onclick = run(async () => {
  const read = await readPage();
  if (read.restricted) return say("This site does not allow autofill. Fill this form by hand.");
  say("Filling");
  const { data, resume, warning } = await api("fill", { candidateId: me!.id, url: read.url });
  const results = await fillFrames(data, resume);
  $("fields").replaceChildren(...results.map((r) => {
    const li = document.createElement("li");
    li.className = r.state;
    li.textContent = `${r.state === "filled" ? "Filled" : r.state === "check" ? "Check" : "Fill in yourself"}: ${r.label}`;
    return li;
  }));
  say(warning ?? "Done. Fill in anything left, press the company's Submit button, then click Log as applied.");
});

$("log").onclick = run(async () => {
  const read = await readPage();
  say("Saving");
  const { id } = await api("apply", { candidateId: me!.id, url: read.url, title: read.title });
  const { server } = await chrome.storage.local.get("server");
  // Same tab: the next company's form when applying to all, otherwise Bench Board's "you applied" page.
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = `${server}/api/go/after?id=${encodeURIComponent(id)}`;
  if (tab?.id) await chrome.tabs.update(tab.id, { url });
  else await chrome.tabs.create({ url });
  window.close();
});

load().catch(() => { $("connect").hidden = false; });
