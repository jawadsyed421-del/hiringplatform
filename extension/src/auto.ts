// Runs on Greenhouse, Lever and Ashby pages. It fills the form only for a job the student approved in Bench Board,
// attaches the resume made for that job, and shows a note. It never clicks Submit.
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
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;top:12px;right:12px;z-index:2147483647;max-width:380px";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<div role="status" style="font:14px/20px system-ui,sans-serif;color:#15212C;background:#fff;border-left:6px solid ${tone === "ok" ? "#0D7A74" : "#D9922E"};
    border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.18);padding:12px 36px 12px 14px"><strong>Bench Board</strong><p style="margin:4px 0 0"></p>
    <button aria-label="Close" style="position:absolute;top:6px;right:8px;border:0;background:none;font-size:18px;cursor:pointer">×</button></div>`;
  root.querySelector("p")!.textContent = text;
  root.querySelector("button")!.addEventListener("click", () => host.remove());
  document.documentElement.append(host);
}

async function main() {
  const res = await chrome.runtime.sendMessage({ type: "pending", url: location.href }).catch(() => null);
  if (res?.expired) return; // not connected: stay quiet on job pages the student did not approve through us
  if (!res?.fill) return;
  if (!(await formReady())) return note(`Approved: ${res.job}. Click the company's Apply button, and the form will be filled.`, "warn");
  const results: Result[] = fillPage(document, res.data, res.resume);
  const filled = results.filter((r) => r.state === "filled").length;
  const left = results.length - filled;
  note(`Filled ${filled} boxes for ${res.job}${results.some((r) => r.label === "Resume attached") ? " and attached your resume" : ""}. `
    + (left ? `${left} marked in orange need you. ` : "") + "Check everything, then press Submit yourself.", left ? "warn" : "ok");
}

main();
