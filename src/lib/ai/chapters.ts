import type { ChapterCode } from "@/lib/types";

export type ChapterTexts = Record<Exclude<ChapterCode, "overall">, string> & { front: string };

const CHAPTER_KEYS = ["introduction", "literature", "methodology", "results", "conclusions"] as const;

/** Title keywords that identify each chapter heading. */
const HEADING_PATTERNS: Record<(typeof CHAPTER_KEYS)[number], RegExp> = {
  introduction: /^(the\s+)?(problem\s+and\s+its\s+(background|setting)|introduction)\b/i,
  literature: /^(review\s+of\s+(related\s+)?literature|related\s+(literature|studies|works?)|literature\s+review|theoretical\s+background)/i,
  methodology: /^(research\s+)?(methodology|methods?\s+(of\s+(research|the\s+study)|and\s+procedures?)|research\s+design\s+and\s+methodology)/i,
  results: /^(results?\s+and\s+discussions?|presentation,?\s+analysis,?\s+and\s+interpretation|results?\b|findings\s+and\s+discussion)/i,
  conclusions: /^(summary\s+of\s+findings|summary,?\s+conclusions?|conclusions?\s+and\s+recommendations?|conclusions?\b)/i,
};

const CHAPTER_WORD = /^chapter\s+(i{1,3}|iv|v|[1-5]|one|two|three|four|five)\b[\s.:\-–—]*(.*)$/i;
const NUMBER_MAP: Record<string, number> = {
  i: 0, "1": 0, one: 0, ii: 1, "2": 1, two: 1, iii: 2, "3": 2, three: 2, iv: 3, "4": 3, four: 3, v: 4, "5": 4, five: 4,
};

interface Marker {
  chapter: number; // 0..4
  index: number; // character offset
  strong: boolean; // "CHAPTER X" heading
}

/** Lines that look like table-of-contents entries ("Introduction ........ 1"). */
function isTocLine(line: string) {
  return /\.{4,}/.test(line) || /\s\d{1,3}$/.test(line) || /\t\d+$/.test(line);
}

/**
 * Splits a thesis into the five standard chapters using its headings.
 * Table-of-contents entries are ignored by requiring real content after a heading.
 */
export function splitChapters(text: string): { chapters: ChapterTexts; detected: Record<string, boolean> } {
  const markers: Marker[] = [];
  let offset = 0;
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (line.length > 0 && line.length < 140 && !isTocLine(line)) {
      const cw = line.match(CHAPTER_WORD);
      if (cw) {
        const n = NUMBER_MAP[cw[1].toLowerCase()];
        if (n !== undefined) markers.push({ chapter: n, index: offset, strong: true });
      } else {
        CHAPTER_KEYS.forEach((key, i) => {
          if (HEADING_PATTERNS[key].test(line) && line.split(/\s+/).length <= 12) {
            markers.push({ chapter: i, index: offset, strong: false });
          }
        });
      }
    }
    offset += rawLine.length + 1;
  }

  // Drop markers that are immediately followed by another marker (TOC / list of headings).
  const meaningful = markers.filter((m, i) => {
    const next = markers.slice(i + 1).find((n) => n.index > m.index);
    return !next || next.index - m.index > 400;
  });

  // Pick the first marker of each chapter that appears after the previous chapter.
  const starts: (number | null)[] = [null, null, null, null, null];
  let cursor = -1;
  for (let c = 0; c < 5; c++) {
    const candidates = meaningful.filter((m) => m.chapter === c && m.index > cursor);
    const pick = candidates.find((m) => m.strong) ?? candidates[0];
    if (pick) {
      starts[c] = pick.index;
      cursor = pick.index;
    }
  }

  const chapters: ChapterTexts = { front: "", introduction: "", literature: "", methodology: "", results: "", conclusions: "" };
  const detected: Record<string, boolean> = {};
  const found = starts
    .map((s, i) => (s === null ? null : { i, s }))
    .filter((x): x is { i: number; s: number } => x !== null);

  if (found.length === 0) {
    chapters.front = text;
    CHAPTER_KEYS.forEach((k) => (detected[k] = false));
    return { chapters, detected };
  }

  chapters.front = text.slice(0, found[0].s);
  found.forEach((f, idx) => {
    const end = idx + 1 < found.length ? found[idx + 1].s : text.length;
    chapters[CHAPTER_KEYS[f.i]] = text.slice(f.s, end).trim();
  });
  CHAPTER_KEYS.forEach((k) => (detected[k] = chapters[k].length > 200));
  return { chapters, detected };
}

/** Builds a chapter-labelled version of the paper for the AI prompt. */
export function labelledPaper(text: string) {
  const { chapters, detected } = splitChapters(text);
  const names: Record<string, string> = {
    front: "FRONT MATTER (title page, abstract, etc.)",
    introduction: "CHAPTER 1 — INTRODUCTION",
    literature: "CHAPTER 2 — REVIEW OF RELATED LITERATURE AND STUDIES",
    methodology: "CHAPTER 3 — RESEARCH METHODOLOGY",
    results: "CHAPTER 4 — RESULTS AND DISCUSSION",
    conclusions: "CHAPTER 5 — SUMMARY, CONCLUSIONS, AND RECOMMENDATIONS",
  };
  const anyDetected = Object.values(detected).some(Boolean);
  if (!anyDetected) {
    return { text: `<paper note="chapter headings could not be detected automatically">\n${text}\n</paper>`, detected };
  }
  const parts = (Object.keys(names) as (keyof ChapterTexts)[])
    .filter((k) => chapters[k].trim().length > 0)
    .map((k) => `<section name="${names[k]}">\n${chapters[k]}\n</section>`);
  return { text: `<paper>\n${parts.join("\n\n")}\n</paper>`, detected };
}
