// Fills fields on the open page. It never clicks anything and never submits.
import { answer, classify, type FillData } from "./map";

export type Result = { label: string; state: "filled" | "check" | "empty" };
export type ResumeFile = { name: string; base64: string };
type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** A wrapping label also contains the dropdown choices; leave those out. */
function textOf(node: Element | null | undefined): string {
  if (!node) return "";
  const copy = node.cloneNode(true) as Element;
  copy.querySelectorAll("select, textarea").forEach((x) => x.remove());
  return clean(copy.textContent);
}

function labelOf(el: Field): string {
  if (el.type === "radio") {
    const legend = clean(el.closest("fieldset")?.querySelector("legend")?.textContent);
    if (legend) return legend;
  }
  const byFor = el.id ? el.ownerDocument.querySelector(`label[for="${el.id.replace(/"/g, '\\"')}"]`) : null;
  const own = textOf(byFor) || textOf(el.closest("label"));
  const aria = clean(el.getAttribute("aria-labelledby")?.split(" ").map((i) => el.ownerDocument.getElementById(i)?.textContent ?? "").join(" "));
  return own || aria || clean(el.getAttribute("aria-label")) || clean(el.getAttribute("placeholder")) || el.name || el.id;
}

function setValue(el: Field, value: string) {
  // The native setter keeps React-based forms in step.
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

const mark = (el: Field) => { el.style.outline = "3px solid #D9922E"; };

export function fillPage(doc: Document, data: FillData, resume: ResumeFile | null): Result[] {
  const results: Result[] = [];
  const radios = new Set<string>();
  for (const el of Array.from(doc.querySelectorAll<Field>("input, select, textarea"))) {
    if (["hidden", "submit", "button", "reset", "image", "checkbox", "password"].includes(el.type) || el.disabled) continue;
    const label = labelOf(el);
    const descriptor = [label, el.name, el.id, el.getAttribute("aria-label"), el.getAttribute("placeholder")].join(" ");

    if (el.type === "file") {
      if (!resume || !/resume|\bcv\b|curriculum/i.test(descriptor)) continue;
      try {
        const bytes = Uint8Array.from(atob(resume.base64), (c) => c.charCodeAt(0));
        const transfer = new DataTransfer();
        transfer.items.add(new File([bytes], resume.name, { type: "application/pdf" }));
        (el as HTMLInputElement).files = transfer.files;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        results.push({ label: "Resume attached", state: "filled" });
      } catch {
        mark(el);
        results.push({ label: "Attach the resume by hand", state: "check" });
      }
      continue;
    }

    // Classify from the visible question first, then from the field's technical names.
    const key = classify(label) ?? classify(descriptor);
    if (key === "private") continue;

    if (el.type === "radio") {
      if (radios.has(el.name)) continue;
      radios.add(el.name);
      const value = key ? answer(key, label, data) : null;
      const options = Array.from(doc.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${el.name}"]`));
      const pick = value && options.find((o) => clean(o.closest("label")?.textContent || o.value).toLowerCase() === value.toLowerCase());
      if (pick) { pick.checked = true; pick.dispatchEvent(new Event("change", { bubbles: true })); results.push({ label, state: "filled" }); }
      else { options.forEach(mark); results.push({ label, state: "empty" }); }
      continue;
    }

    if (el.value && el.tagName !== "SELECT") continue; // never overwrite what is already typed
    const value = key ? answer(key, label, data) : null;
    if (value !== null && el.tagName === "SELECT") {
      const option = Array.from((el as HTMLSelectElement).options).find((o) => clean(o.text).toLowerCase() === value.toLowerCase());
      if (option) { setValue(el, option.value); results.push({ label, state: "filled" }); continue; }
    } else if (value !== null && !(el.type === "number" && Number.isNaN(Number(value))) && el.type !== "date") {
      setValue(el, value); results.push({ label, state: "filled" }); continue;
    }
    mark(el);
    results.push({ label, state: key ? "check" : "empty" });
  }
  return results;
}
