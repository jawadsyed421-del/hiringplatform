// Made-up company emails, written by hand to look like the usual ones.
import { describe, expect, it } from "vitest";
import { nextStatus, sortReply, whichEmployer } from "../lib/email/replies";
import { seal, unseal } from "../lib/email/gmail";
import { formUrl } from "../lib/job-key";

describe("sorting company replies", () => {
  it.each([
    ["Thank you for applying to Examplely", "We have received your application for Backend Engineer. If your experience is a match, we will contact you to schedule an interview.", "received"],
    ["Your application to Examplely", "Thank you for your interest. Unfortunately, we have decided to move forward with other candidates whose experience more closely matches.", "rejected"],
    ["Update on your application", "After careful review we will not be moving forward with your application at this time.", "rejected"],
    ["Interview invitation: Backend Engineer", "We'd love to set up some time with you. Please share your availability for a 30 minute phone screen.", "interview"],
    ["Next steps with Examplely", "Please book a time for your technical interview here: calendly.com/examplely/tech", "interview"],
    ["Your offer from Examplely", "We are pleased to extend you an offer for the role. The offer letter is attached.", "offer"],
    ["Examplely newsletter", "Read about our latest product launch.", null],
  ])("%s", (subject, text, expected) => {
    expect(sortReply(subject, text)).toBe(expected);
  });

  it("finds the company from the sender or subject, and refuses to guess", () => {
    const employers = ["Examplely", "Sample Corp", "Acme"];
    expect(whichEmployer("Examplely Recruiting <no-reply@greenhouse.io>", "Thanks for applying", "", employers)).toBe("Examplely");
    expect(whichEmployer("no-reply@ashbyhq.com", "Your application", "Thanks for applying to Sample Corp.", employers)).toBe("Sample Corp");
    expect(whichEmployer("jobs@lever.co", "Update", "Acme and Examplely are both mentioned", employers)).toBeNull();
  });

  it("never moves an application backwards", () => {
    expect(nextStatus("applied", "interview")).toBe("interview");
    expect(nextStatus("interview", "received")).toBeNull();
    expect(nextStatus("offer", "rejected")).toBeNull();
    expect(nextStatus("interview", "rejected")).toBe("rejected");
    expect(nextStatus("rejected", "interview")).toBeNull();
    expect(nextStatus("rejected", "offer")).toBe("offer");
  });
});

describe("stored email key", () => {
  it("is encrypted and only opens with the server key", () => {
    process.env.EMAIL_TOKEN_KEY = "a-made-up-test-key-that-is-long-enough-123";
    const sealed = seal("pretend-refresh-token");
    expect(sealed).not.toContain("pretend");
    expect(unseal(sealed)).toBe("pretend-refresh-token");
    process.env.EMAIL_TOKEN_KEY = "a-different-made-up-key-that-is-long-enough";
    expect(() => unseal(sealed)).toThrow();
  });
});

describe("Approve opens the form itself", () => {
  const id = "0a1b2c3d-1111-4222-8333-444455556666";
  it("goes one page further on Lever and Ashby, and leaves others alone", () => {
    expect(formUrl(`https://jobs.lever.co/acme/${id}`)).toBe(`https://jobs.lever.co/acme/${id}/apply`);
    expect(formUrl(`https://jobs.lever.co/acme/${id}/apply`)).toBe(`https://jobs.lever.co/acme/${id}/apply`);
    expect(formUrl(`https://jobs.ashbyhq.com/acme/${id}`)).toBe(`https://jobs.ashbyhq.com/acme/${id}/application`);
    expect(formUrl("https://job-boards.greenhouse.io/acme/jobs/123")).toBe("https://job-boards.greenhouse.io/acme/jobs/123");
  });
});
