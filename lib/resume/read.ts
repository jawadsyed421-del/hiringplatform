import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

export async function readResume(name: string, bytes: Uint8Array): Promise<string> {
  const lower = name.toLowerCase();
  let text: string;
  if (lower.endsWith(".pdf")) text = (await extractText(await getDocumentProxy(bytes), { mergePages: true })).text;
  else if (lower.endsWith(".docx")) text = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
  else throw new Error("Upload a PDF or DOCX file.");
  if (text.trim().length < 80) throw new Error("No readable text in this file. Scanned images cannot be read. Upload a text PDF or DOCX.");
  return text;
}
