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
