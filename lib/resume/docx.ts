import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import type { Resume } from "../tailor";

const p = (text: string, bold = false) => new Paragraph({ children: [new TextRun({ text, bold })] });
const head = (text: string) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });

export const resumeDocx = (r: Resume) => Packer.toBuffer(new Document({
  styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 900, bottom: 900, left: 900, right: 900 } } },
    children: [
      new Paragraph({ text: r.name, heading: HeadingLevel.HEADING_1 }),
      p([r.email, r.phone, r.location].filter(Boolean).join("  |  ")),
      ...(r.summary.text ? [head("Summary"), p(r.summary.text)] : []),
      head("Skills"), p(r.skills.join(", ")),
      head("Experience"),
      ...r.experience.flatMap((e) => [p([e.title, e.employer].filter(Boolean).join(", "), true), p(e.dates),
        ...e.bullets.map((b) => new Paragraph({ text: b.text, bullet: { level: 0 } }))]),
      ...(r.education.length ? [head("Education"), ...r.education.map((x) => p(x))] : []),
      ...(r.certifications.length ? [head("Certifications"), ...r.certifications.map((x) => p(x))] : []),
    ],
  }],
}));
