// Runs on Greenhouse, Lever and Ashby pages. It fills the form only for a job the student approved in Bench Board,
// attaches the resume made for that job, and shows a note. It never clicks Submit: the student does.
// When the company's page then says the application was received, it takes the student back to Bench Board.
import { fillPage, type Result } from "./fill";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Ashby and embedded Greenhouse forms appear a moment after the page loads. */
async function formReady(): Promise<boolean> {
  for (let i = 0; i < 40; i++) {
    const boxes = document.querySelectorAll("input[type=email], input[type=text], input[type=tel], input:not([type])");
    if (boxes.length >= 2) return true;
    await wait(500);
  }
  return false;
}

function note(text: string, tone: "ok" | "warn") {
  document.getElementById("bench-board-note")?.remove();
  const host = document.createElement("div");
  host.id = "bench-board-note";
  host.style.cssText = "position:fixed;top:12px;right:12px;z-index:2147483647;max-width:380px";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<div role="status" style="font:14px/20px system-ui,sans-serif;color:#15212C;background:#fff;border-left:6px solid ${tone === "ok" ? "#0D7A74" : "#D9922E"};
    border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.18);padding:12px 36px 12px 14px"><strong>Bench Board</strong><p style="margin:4px 0 0"></p>
    <button aria-label="Close" style="position:absolute;top:6px;right:8px;border:0;background:none;font-size:18px;cursor:pointer">×</button></div>`;
  root.querySelector("p")!.textContent = text;
  root.querySelector("button")!.addEventListener("click", () => host.remove());
  document.documentElement.append(host);
}

// What companies' pages say once an application has gone through.
const SENT_TEXT = /thank(s| you) for (applying|your application|your interest|submitting)|application (has been |was )?(submitted|received|sent)|we('ve| have)? received your application|successfully (submitted|applied)/gi;
const SENT_URL = /\/(thanks|thank-you|confirmation|submitted|success)(\/|$|\?)/i;
const sentWords = () => (document.body?.innerText ?? "").match(SENT_TEXT)?.length ?? 0;
/** Job ads often already say "thank you for your interest", so on the form page only new confirmation text counts. */
const looksSent = (before = 0) => SENT_URL.test(location.pathname) || sentWords() > before;

async function finish(url: string) {
  await chrome.storage.local.remove("sent");
  note("Application sent. Logging it and taking you back to Bench Board for your next job.", "ok");
  chrome.runtime.sendMessage({ type: "submitted", url, title: document.title });
}

/** After the student presses Submit: wait up to 30 seconds for the company to confirm. A form with errors never confirms. */
function watchForSubmit() {
  let watching = false;
  const arm = async () => {
    if (watching) return;
    watching = true;
    const url = location.href;
    const before = sentWords();
    // Some sites (Lever) load a new "thanks" page; remember the job so that page can finish the step.
    await chrome.storage.local.set({ sent: { url, host: location.host, at: Date.now() } });
    for (let i = 0; i < 60; i++) {
      await wait(500);
      if (looksSent(before)) return finish(url);
    }
    watching = false;
  };
  document.addEventListener("submit", () => void arm(), true);
  document.addEventListener("click", (e) => {
    const b = (e.target as Element | null)?.closest("button, input[type=submit], [role=button]");
    const text = (b?.textContent || (b as HTMLInputElement | null)?.value || "").trim();
    if (b && /submit|send application|^apply( now)?$/i.test(text)) void arm();
  }, true);
}

async function main() {
  // A "thanks" page right after the student submitted on this site.
  const { sent } = (await chrome.storage.local.get("sent")) as { sent?: { url: string; host: string; at: number } };
  if (sent && sent.host === location.host && Date.now() - sent.at < 3 * 60_000) {
    // A new page counts as "sent" only if its address says so, or it thanks the student and has no form any more.
    const thanked = () => SENT_URL.test(location.pathname) || (sentWords() > 0 && !document.querySelector("input[type=email], input[type=file]"));
    for (let i = 0; i < 10 && !thanked(); i++) await wait(500);
    if (thanked()) return finish(sent.url);
  }

  const res = await chrome.runtime.sendMessage({ type: "pending", url: location.href }).catch(() => null);
  if (!res?.fill) return; // not a job the student approved through Bench Board: do nothing here
  if (!(await formReady())) return note(`Approved: ${res.job}. Click the company's Apply button, and the form will be filled.`, "warn");
  const results: Result[] = fillPage(document, res.data, res.resume);
  const filled = results.filter((r) => r.state === "filled").length;
  const left = results.length - filled;
  note(`Filled ${filled} boxes for ${res.job}${results.some((r) => r.label === "Resume attached") ? " and attached your resume" : ""}. `
    + (left ? `${left} marked in orange need you. ` : "") + "Check everything, then press Submit. We take you to the next job after that.", left ? "warn" : "ok");
  watchForSubmit();
}

main();
