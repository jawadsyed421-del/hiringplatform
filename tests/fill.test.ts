// Fixtures are small hand-written imitations of each system's markup, not saved copies of real pages.
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { fillPage } from "../extension/src/fill";
import type { FillData } from "../extension/src/map";

const data: FillData = {
  fullName: "Testy McExample", email: "testy@example.com", phone: "5550100101", linkedin: "", city: "Dallas", region: "TX", visa: "H-1B",
  relocate: true, rateAmount: 68, ratePeriod: "hourly", notice: "2 weeks", skills: [{ name: "Java", years: 8 }], employer: "Placeholder Bank", jobTitle: "Developer",
};

const fixtures: Record<string, string> = {
  greenhouse: `<label for="first_name">First Name</label><input id="first_name"><label for="last_name">Last Name</label><input id="last_name"><label for="email">Email</label><input id="email">`,
  lever: `<input name="name" placeholder="Full name"><input name="email" aria-label="Email"><input name="org" aria-label="Current company">`,
  workday: `<span id="l1">First Name</span><input aria-labelledby="l1" data-automation-id="legalNameSection_firstName"><span id="l2">Email</span><input aria-labelledby="l2">`,
  icims: `<label>First name<input name="PersonProfileFields.FirstName"></label><label>Email<input name="PersonProfileFields.Email"></label>`,
  generic: `<input placeholder="Your name"><input placeholder="E-mail">`,
};

const run = (html: string) => {
  const dom = new JSDOM(`<form>${html}<button type="submit">Submit</button></form>`);
  for (const k of ["Event"] as const) (globalThis as Record<string, unknown>)[k] = dom.window[k];
  let submitted = 0, clicked = 0;
  dom.window.document.addEventListener("submit", () => submitted++);
  dom.window.document.addEventListener("click", () => clicked++);
  const results = fillPage(dom.window.document, data, null);
  const value = (sel: string) => dom.window.document.querySelector<HTMLInputElement>(sel)!.value;
  return { results, value, submitted: () => submitted, clicked: () => clicked };
};

describe("form filling", () => {
  it.each(Object.entries(fixtures))("fills the %s sample and never submits", (_, html) => {
    const r = run(html);
    expect(r.results.filter((x) => x.state === "filled").length).toBeGreaterThanOrEqual(2);
    expect(r.submitted() + r.clicked()).toBe(0);
  });

  it("answers screening questions only when certain, and skips diversity questions", () => {
    const yn = '<option value="">Choose</option><option>Yes</option><option>No</option>';
    const r = run(`<label>Will you need visa sponsorship?<select name="s">${yn}</select></label>
      <label>Are you legally authorized to work in the United States?<select name="a">${yn}</select></label>
      <label>Years of Java experience<input name="y"></label>
      <label>Years of Rust experience<input name="r"></label>
      <label>Gender<input name="g"></label>`);
    expect(r.value("[name=s]")).toBe("Yes");
    expect(r.value("[name=a]")).toBe(""); // H-1B is not certain
    expect(r.value("[name=y]")).toBe("8");
    expect(r.value("[name=r]")).toBe("");
    expect(r.value("[name=g]")).toBe("");
    expect(r.results.some((x) => /gender/i.test(x.label))).toBe(false);
  });
});

// Hand-written imitations of how the three job sites lay out their forms (see the comment at the top).
const resume = { name: "Testy-McExample-resume.pdf", base64: btoa("%PDF-1.4 practice") };
const citizen: FillData = { ...data, visa: "US Citizen", linkedin: "https://linkedin.com/in/testy-example" };

const lever = `
  <ul><li class="application-question"><div class="application-label">Resume/CV</div><input type="file" id="resume-upload-input" name="resume"></li>
  <li class="application-question"><div class="application-label">Full name</div><div class="application-field"><input name="name" type="text"></div></li>
  <li class="application-question"><div class="application-label">Email</div><div class="application-field"><input name="email" type="email"></div></li>
  <li class="application-question"><div class="application-label">LinkedIn URL</div><div class="application-field"><input name="urls[LinkedIn]"></div></li>
  <li class="application-question"><div class="application-label">Would you now or in the future require work authorization to work in the US?</div>
    <div class="application-field"><label><input type="radio" name="cards[abc][field0]" value="Yes">Yes</label><label><input type="radio" name="cards[abc][field0]" value="No">No</label></div></li>
  <li class="application-question"><div class="application-label">Why do you want to work here?</div><div class="application-field"><textarea name="cards[abc][field1]"></textarea></div></li></ul>`;

const greenhouse = `
  <label for="first_name">First Name</label><input id="first_name"><label for="last_name">Last Name</label><input id="last_name">
  <label for="email">Email</label><input id="email"><label for="question_101">LinkedIn Profile</label><input id="question_101" aria-label="LinkedIn Profile">
  <label for="resume">Resume/CV</label><input type="file" id="resume" class="visually-hidden">
  <label for="cover_letter">Cover Letter</label><input type="file" id="cover_letter">
  <label for="country" id="country-label">Country</label><input id="country" class="select__input" role="combobox" aria-labelledby="country-label">`;

const ashby = `
  <input type="file">
  <div class="_fieldEntry_x"><label for="_systemfield_name">Full Name</label><input id="_systemfield_name" name="_systemfield_name"></div>
  <div class="_fieldEntry_x"><label for="_systemfield_email">Email</label><input id="_systemfield_email" type="email"></div>
  <div class="_fieldEntry_x"><label for="p1">Phone</label><input id="p1" type="tel"></div>
  <div class="_fieldEntry_x"><label>Location</label><input role="combobox"></div>
  <div class="_fieldEntry_x"><label for="_systemfield_resume">Resume</label><input type="file" id="_systemfield_resume"></div>
  <fieldset class="_fieldEntry_x"><label>Gender</label>
    <input type="radio" id="g-0" name="g"><label for="g-0">Male</label><input type="radio" id="g-1" name="g"><label for="g-1">Female</label></fieldset>`;

const fill = (html: string, who: FillData) => {
  const dom = new JSDOM(`<form>${html}<button type="submit">Submit</button></form>`);
  const w = dom.window as unknown as Record<string, unknown>;
  for (const k of ["Event", "File", "DataTransfer"]) (globalThis as Record<string, unknown>)[k] = w[k];
  // JSDOM has no DataTransfer; a tiny stand-in lets the attach step run like it does in Chrome.
  if (!w.DataTransfer) (globalThis as Record<string, unknown>).DataTransfer = class { files: File[] = []; items = { add: (f: File) => this.files.push(f) }; };
  const doc = dom.window.document;
  for (const input of Array.from(doc.querySelectorAll<HTMLInputElement>("input[type=file]")))
    Object.defineProperty(input, "files", { configurable: true, writable: true, value: [] });
  let submitted = 0, clicked = 0;
  doc.addEventListener("submit", () => submitted++);
  doc.addEventListener("click", () => clicked++);
  const results = fillPage(doc, who, resume);
  const $ = <T extends Element = HTMLInputElement>(sel: string) => doc.querySelector(sel) as unknown as T;
  return { results, $, touched: () => submitted + clicked };
};

describe("job site forms", () => {
  it("Lever: attaches the resume, fills the boxes, reads questions from the label above them", () => {
    const r = fill(lever, citizen);
    expect(r.results[0]).toEqual({ label: "Resume attached", state: "filled" });
    expect((r.$("#resume-upload-input") as unknown as { files: File[] }).files[0]!.name).toBe(resume.name);
    expect(r.$("[name=name]").value).toBe("Testy McExample");
    expect(r.$("[name=email]").value).toBe("testy@example.com");
    expect(r.$("[name='urls[LinkedIn]']").value).toBe(citizen.linkedin);
    // A US citizen does not need work authorization: the answer is No, not Yes.
    expect(r.$<HTMLInputElement>("input[value=No]").checked).toBe(true);
    expect(r.$<HTMLInputElement>("input[value=Yes]").checked).toBe(false);
    expect(r.results.find((x) => /why do you want/i.test(x.label))?.state).toBe("empty");
    expect(r.touched()).toBe(0);
  });

  it("Greenhouse: fills names, attaches only the resume, leaves pick lists to the student", () => {
    const r = fill(greenhouse, citizen);
    expect(r.$("#first_name").value).toBe("Testy");
    expect(r.$("#last_name").value).toBe("McExample");
    expect(r.$("#question_101").value).toBe(citizen.linkedin);
    expect((r.$("#resume") as unknown as { files: File[] }).files).toHaveLength(1);
    expect((r.$("#cover_letter") as unknown as { files: File[] }).files).toHaveLength(0);
    expect(r.$("#country").value).toBe("");
    expect(r.results.find((x) => /country/i.test(x.label))?.state).toBe("check");
    expect(r.touched()).toBe(0);
  });

  it("Ashby: uses the resume box (not the 'autofill from resume' box) and skips diversity questions", () => {
    const r = fill(ashby, citizen);
    expect((r.$("input[type=file]:not([id])") as unknown as { files: File[] }).files).toHaveLength(0);
    expect((r.$("#_systemfield_resume") as unknown as { files: File[] }).files).toHaveLength(1);
    expect(r.$("#_systemfield_name").value).toBe("Testy McExample");
    expect(r.$("#p1").value).toBe("5550100101");
    expect(r.$("[role=combobox]").value).toBe("");
    expect(r.results.some((x) => /gender/i.test(x.label))).toBe(false);
    expect(r.touched()).toBe(0);
  });
});
