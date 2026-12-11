import "server-only";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

/** Extracts plain text from an uploaded PDF or DOCX file. */
export async function extractDocumentText(data: ArrayBuffer, fileType: "pdf" | "docx"): Promise<string> {
  let text = "";
  if (fileType === "pdf") {
    const pdf = await getDocumentProxy(new Uint8Array(data));
    const result = await extractText(pdf, { mergePages: true });
    text = result.text;
  } else {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(data) });
    text = result.value;
  }
  return normalizeText(text);
}

export function normalizeText(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t ]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countWords(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}
