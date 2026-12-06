// Injected only when the person clicks a button in the popup. It runs in the page and in any form frame inside it.
import { fillPage, type ResumeFile } from "./fill";
import type { FillData } from "./map";

const restricted = () => /(^|\.)(linkedin|indeed|glassdoor)\.com$/.test(location.hostname);

const helper = {
  fill(data: FillData, resume: ResumeFile | null) {
    if (restricted()) return [];
    return fillPage(document, data, resume);
  },
  read() {
    const selected = String(getSelection() ?? "").trim();
    return { restricted: restricted(), title: document.title, url: location.href,
      text: (selected || (restricted() ? "" : document.body.innerText)).slice(0, 20000) };
  },
};
(globalThis as unknown as { benchBoard: typeof helper }).benchBoard = helper;
export type Helper = typeof helper;
