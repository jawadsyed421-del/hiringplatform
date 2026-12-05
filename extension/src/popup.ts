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

async function page<T>(message: unknown): Promise<T> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await chrome.scripting.executeScript({ target: { tabId: tab!.id! }, files: ["content.js"] });
  return chrome.tabs.sendMessage(tab!.id!, message);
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

$("save-code").onclick = run(async () => {
  await chrome.storage.local.set({ server: "http://localhost:3000", code: $<HTMLInputElement>("code").value.trim() });
  await load();
  say("Connected");
});

$("fill").onclick = run(async () => {
  person = $<HTMLSelectElement>("candidate").value;
  const read = await page<Read>({ type: "read" });
  if (read.restricted) return say("This site does not allow autofill. Fill this form by hand.");
  say("Filling");
  const { data, resume, warning } = await api("fill", { candidateId: person, url: read.url });
  const results = await page<{ label: string; state: string }[]>({ type: "fill", data, resume });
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
  const read = await page<Read>({ type: "read" });
  if (!read.text) return say("Highlight the job description on the page, then click Save this job.");
  say("Saving job");
  const { score } = await api("save", { candidateId: $<HTMLSelectElement>("candidate").value, url: read.url,
    title: $<HTMLInputElement>("title").value || read.title, employer: $<HTMLInputElement>("company").value, description: read.text });
  say(`Job saved. Match score ${score}. Open Jobs in the app to tailor the resume.`);
});

$("log").onclick = run(async () => {
  const read = await page<Read>({ type: "read" });
  await api("apply", { candidateId: person, url: read.url, title: $<HTMLInputElement>("title").value, employer: $<HTMLInputElement>("company").value });
  say("Logged as applied");
});

load().catch(() => { $("connect").hidden = false; });
