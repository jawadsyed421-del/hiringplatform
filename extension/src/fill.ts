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

const quote = (s: string) => s.replace(/["\\]/g, "\\$&");
const byFor = (el: Element) => el.id ? el.ownerDocument.querySelector(`label[for="${quote(el.id)}"]`) : null;

// The boxes that hold one question on Lever (.application-question), Ashby (fieldEntry) and plain forms (fieldset).
const BOX = "fieldset, .application-question, .application-field, [class*='fieldEntry'], [class*='field-wrapper']";

/** The question a field belongs to, read from the box around it (not an option's own label). */
function questionOf(el: Field): string {
  // Lever puts the choices in an inner box; the question sits in the outer one.
  for (let box = el.closest(BOX); box; box = box.parentElement?.closest(BOX) ?? null) {
    for (const head of Array.from(box.querySelectorAll("legend, .application-label, label"))) {
      if (head.querySelector("input, select, textarea")) continue;
      const id = head.getAttribute("for");
      const target = id ? box.querySelector(`[id="${quote(id)}"]`) : null;
      if (target && ["radio", "checkbox"].includes((target as HTMLInputElement).type)) continue;
      const text = textOf(head).replace(/\s*[*✱]\s*$/, "");
      if (text) return text;
    }
  }
  return "";
}

function labelOf(el: Field): string {
  if (el.type === "radio") {
    const question = questionOf(el);
    if (question) return question;
  }
  const own = textOf(byFor(el)) || textOf(el.closest("label"));
  const aria = clean(el.getAttribute("aria-labelledby")?.split(" ").map((i) => el.ownerDocument.getElementById(i)?.textContent ?? "").join(" "));
  return own || aria || clean(el.getAttribute("aria-label")) || questionOf(el) || clean(el.getAttribute("placeholder")) || el.name || el.id;
}

const optionText = (o: HTMLInputElement) => clean(textOf(byFor(o)) || o.closest("label")?.textContent || o.value).toLowerCase();

function setValue(el: Field, value: string) {
  // The native setter keeps React-based forms in step.
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

const mark = (el: Field) => { el.style.outline = "3px solid #D9922E"; };

/** Search-as-you-type pick lists (Greenhouse country, Ashby location) only accept a choice clicked from their list. */
const isPickList = (el: Field) => el.getAttribute("role") === "combobox" || el.classList.contains("select__input");

function attach(el: HTMLInputElement, resume: ResumeFile): boolean {
  try {
    const bytes = Uint8Array.from(atob(resume.base64), (c) => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], resume.name, { type: "application/pdf" }));
    el.files = transfer.files;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  } catch {
    return false;
  }
}

export function fillPage(doc: Document, data: FillData, resume: ResumeFile | null): Result[] {
  const results: Result[] = [];
  const radios = new Set<string>();
  const all = Array.from(doc.querySelectorAll<Field>("input, select, textarea"))
    .filter((el) => !["hidden", "submit", "button", "reset", "image", "checkbox", "password"].includes(el.type) && !el.disabled);

  // The resume goes first: Lever reads it and fills some boxes itself.
  for (const el of all.filter((x) => x.type === "file")) {
    const descriptor = [labelOf(el), el.name, el.id, el.getAttribute("aria-label")].join(" ");
    if (!/resume|\bcv\b|curriculum/i.test(descriptor) || /cover/i.test(descriptor)) continue;
    if (!resume) { mark(el); results.push({ label: "Attach the resume by hand", state: "check" }); continue; }
    if ((el as HTMLInputElement).files?.length) continue; // already attached
    if (attach(el as HTMLInputElement, resume)) results.push({ label: "Resume attached", state: "filled" });
    else { mark(el); results.push({ label: "Attach the resume by hand", state: "check" }); }
    break; // one resume box is enough
  }

  for (const el of all) {
    if (el.type === "file") continue;
    const label = labelOf(el);
    const descriptor = [label, el.name, el.id, el.getAttribute("aria-label"), el.getAttribute("placeholder")].join(" ");

    // Classify from the visible question first, then from the field's technical names.
    const key = classify(label) ?? classify(descriptor);
    if (key === "private") continue;

    if (isPickList(el)) {
      if (!el.value) { mark(el); results.push({ label: `${label} (choose from the list yourself)`, state: "check" }); }
      continue;
    }

    if (el.type === "radio") {
      if (radios.has(el.name)) continue;
      radios.add(el.name);
      const value = key ? answer(key, label, data) : null;
      const options = Array.from(doc.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${quote(el.name)}"]`));
      const pick = value && options.find((o) => optionText(o) === value.toLowerCase());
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
