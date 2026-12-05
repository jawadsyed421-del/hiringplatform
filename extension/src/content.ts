// Injected only when the recruiter clicks a button in the popup.
import { fillPage } from "./fill";

const w = window as unknown as { benchBoard?: boolean };
if (!w.benchBoard) {
  w.benchBoard = true;
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type === "fill") reply(fillPage(document, msg.data, msg.resume));
    if (msg.type === "read") {
      const restricted = /(^|\.)(linkedin|indeed|glassdoor)\.com$/.test(location.hostname);
      const selected = String(getSelection() ?? "").trim();
      reply({ restricted, title: document.title, url: location.href,
        text: (selected || (restricted ? "" : document.body.innerText)).slice(0, 20000) });
    }
  });
}
