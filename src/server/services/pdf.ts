import crypto from "crypto";
import fs from "fs/promises";
import { ensureStorageDirs, resolveContractPdfPath } from "./providers";

/**
 * Minimal, zero-dependency, standards-compliant PDF 1.4 generator.
 * Produces deterministic, multi-page PDF documents from immutable contract snapshots.
 */

const CYRILLIC_TO_LATIN: Record<string, string> = {
  А: "A", Б: "B", В: "V", Г: "G", Д: "D", Е: "E", Ё: "Yo", Ж: "J", З: "Z", И: "I", Й: "Y",
  К: "K", Л: "L", М: "M", Н: "N", О: "O", П: "P", Р: "R", С: "S", Т: "T", У: "U", Ф: "F",
  Х: "X", Ц: "Ts", Ч: "Ch", Ш: "Sh", Щ: "Sh", Ъ: "'", Ы: "I", Ь: "", Э: "E", Ю: "Yu", Я: "Ya",
  Ў: "O'", Қ: "Q", Ғ: "G'", Ҳ: "H",
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "'", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
  ў: "o'", қ: "q", ғ: "g'", ҳ: "h",
};

function sanitizePdfText(input: string): string {
  let out = input
    .replace(/[\u2018\u2019\u02BC\u02BB`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00B9/g, "-1")
    .replace(/\u00B7/g, " - ");

  let result = "";
  for (const ch of out) {
    if (CYRILLIC_TO_LATIN[ch] !== undefined) {
      result += CYRILLIC_TO_LATIN[ch];
    } else if (ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) <= 126) {
      result += ch;
    } else if (ch === "\n" || ch === "\t") {
      result += ch === "\t" ? "  " : "\n";
    } else {
      result += " ";
    }
  }
  return result;
}

function escapePdfString(line: string): string {
  return line.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrapLines(text: string, maxChars: number): string[] {
  const result: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    if (rawLine.trim() === "") {
      result.push("");
      continue;
    }
    const words = rawLine.split(/\s+/);
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current += " " + word;
      } else {
        result.push(current);
        current = word;
      }
      while (current.length > maxChars) {
        result.push(current.slice(0, maxChars));
        current = current.slice(maxChars);
      }
    }
    if (current) result.push(current);
  }
  return result;
}

export interface ContractPdfInput {
  contractId: string;
  contractNumber: string;
  versionNo: number;
  templateVersionNumber: number;
  status: string;
  isDraftTemplate: boolean;
  renderedText: string;
  documentHash: string;
  createdAt: Date;
  expiresAt: Date;
  fullySignedAt?: Date | null;
  acceptances: Array<{
    role: string;
    userName: string;
    decision: string;
    method: string;
    otpReference?: string | null;
    ipAddress?: string | null;
    createdAt: Date;
  }>;
}

export function buildContractPdfBuffer(input: ContractPdfInput): Buffer {
  const headerLines = [
    "PETGO - ELEKTRON XIZMAT SHARTNOMASI",
    "====================================================================",
    `Shartnoma ID: ${input.contractId}`,
    `Shartnoma raqami: ${input.contractNumber} | Versiya: v${input.versionNo} (Shablon v${input.templateVersionNumber})`,
    `Holat: ${input.status}${input.isDraftTemplate ? " [QORALAMA SHABLON]" : ""}`,
    `Yaratilgan: ${input.createdAt.toISOString()} | Amal qilish muddati: ${input.expiresAt.toISOString()}`,
    ...(input.fullySignedAt ? [`To'liq tasdiqlangan: ${input.fullySignedAt.toISOString()}`] : []),
    `Hujjat SHA-256 xeshi: ${input.documentHash}`,
    "--------------------------------------------------------------------",
    "",
  ];

  const footerLines = [
    "",
    "====================================================================",
    "ELEKTRON TASDIQLASH VA DALILLAR JADVALI",
    "--------------------------------------------------------------------",
    ...(input.acceptances.length === 0
      ? ["Hozircha tomonlar tomonidan tasdiqlash qayd etilmagan."]
      : input.acceptances.map(
          (a) =>
            `${a.role} | ${a.userName} | Qaror: ${a.decision} | Usul: ${a.method}` +
            (a.otpReference ? ` | OTP: ${a.otpReference}` : "") +
            ` | Vaqt: ${a.createdAt.toISOString()}` +
            (a.ipAddress ? ` | IP: ${a.ipAddress}` : "")
        )),
    "--------------------------------------------------------------------",
    "Izoh: Oddiy akkaunt roziligi O'RQ-792 bo'yicha elektron rozilik hisoblanadi",
    "va malakali elektron raqamli imzo (E-IMZO) o'rnini avtomatik bosmaydi.",
  ];

  const fullText = sanitizePdfText(
    [...headerLines, input.renderedText, ...footerLines].join("\n")
  );
  const allLines = wrapLines(fullText, 86);

  const linesPerPage = 52;
  const pages: string[][] = [];
  for (let i = 0; i < allLines.length; i += linesPerPage) {
    pages.push(allLines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push([""]);

  // Build PDF objects:
  // 1: Catalog, 2: Pages, 3: Font (Helvetica), 4: FontBold (Helvetica-Bold)
  // For each page i: content stream (5 + 2*i), page object (6 + 2*i)
  const objects: string[] = [];
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  const pageRefs = pages.map((_, idx) => `${6 + idx * 2} 0 R`).join(" ");
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [ ${pageRefs} ] /Count ${pages.length} >>\nendobj\n`);
  objects.push("3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");
  objects.push("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n");

  pages.forEach((pageLines, idx) => {
    const contentObjNum = 5 + idx * 2;
    const pageObjNum = 6 + idx * 2;

    const streamOps: string[] = [
      "BT",
      "/F1 9.5 Tf",
      "13.5 TL",
      "45 790 Td",
    ];
    pageLines.forEach((line, lineIdx) => {
      const escaped = escapePdfString(line);
      if (idx === 0 && lineIdx === 0) {
        streamOps.push("/F2 12 Tf");
        streamOps.push(`(${escaped}) Tj`);
        streamOps.push("/F1 9.5 Tf");
      } else {
        streamOps.push(`T* (${escaped}) Tj`);
      }
    });
    streamOps.push("ET");
    streamOps.push(
      `BT /F1 8 Tf 45 28 Td (PetGO | ${escapePdfString(input.contractNumber)} | Sahifa ${idx + 1}/${pages.length}) Tj ET`
    );

    const streamBody = streamOps.join("\n");
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${Buffer.byteLength(streamBody, "ascii")} >>\nstream\n${streamBody}\nendstream\nendobj\n`
    );
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
  });

  const chunks: string[] = ["%PDF-1.4\n"];
  const offsets: number[] = [0];
  let byteOffset = Buffer.byteLength(chunks[0], "ascii");

  for (const obj of objects) {
    offsets.push(byteOffset);
    chunks.push(obj);
    byteOffset += Buffer.byteLength(obj, "ascii");
  }

  const xrefOffset = byteOffset;
  chunks.push(`xref\n0 ${objects.length + 1}\n`);
  chunks.push("0000000000 65535 f \n");
  for (let i = 1; i <= objects.length; i++) {
    chunks.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  chunks.push(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  return Buffer.from(chunks.join(""), "ascii");
}

export async function generateAndStoreContractPdf(input: ContractPdfInput): Promise<{
  storageKey: string;
  pdfHash: string;
  buffer: Buffer;
}> {
  await ensureStorageDirs();
  const buffer = buildContractPdfBuffer(input);
  const pdfHash = crypto.createHash("sha256").update(buffer).digest("hex");
  const safeNum = input.contractNumber.replace(/[^A-Za-z0-9_-]/g, "_");
  const storageKey = `contract_${safeNum}_v${input.versionNo}_${input.status.toLowerCase()}.pdf`;
  await fs.writeFile(resolveContractPdfPath(storageKey), buffer);
  return { storageKey, pdfHash, buffer };
}
