import "server-only";
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { APP_NAME, CHAPTERS, chapterById, FINDING_TYPES, PRIORITIES, REC_STATUSES, RESEARCH_TYPES } from "@/lib/constants";
import type { ChapterScore, Finding, FindingType, Recommendation } from "@/lib/types";
import { formatDate, scoreBand } from "@/lib/utils";

/* ---------------------------------------------------------------------------
   Data passed in by the API route (already filtered by RLS to the owner).
   --------------------------------------------------------------------------- */
export interface ReportPdfData {
  report: { id: string; overall_score: number | null; summary: string | null; engine: "ai" | "offline"; completed_at: string | null };
  paper: { title: string; research_type: string; academic_year: string; file_name: string; description: string | null; category: string };
  student: { full_name: string; program: string | null; student_number: string | null; institution: string | null };
  scores: ChapterScore[];
  findings: Finding[];
  recommendations: Recommendation[];
}

/* The PDF uses the standard Helvetica/Times fonts (no font files to ship), which cover
   Western European characters only. AI text can contain other symbols, so map the common
   ones and drop anything the fonts cannot draw. */
const REPLACE: Record<string, string> = {
  "→": "->",
  "←": "<-",
  "⇒": "=>",
  "≥": ">=",
  "≤": "<=",
  "≠": "!=",
  "≈": "~",
  "−": "-",
  "‑": "-",
  "✓": "-",
  "✔": "-",
  "✗": "x",
  "★": "*",
  "▪": "•",
  "◦": "•",
  "●": "•",
  " ": " ",
  "​": "",
};
const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
export function pdfSafe(input: string | null | undefined): string {
  if (!input) return "";
  let out = "";
  for (const ch of input.normalize("NFC")) {
    if (REPLACE[ch] !== undefined) {
      out += REPLACE[ch];
      continue;
    }
    const code = ch.codePointAt(0)!;
    if (ch === "\n" || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.has(ch)) {
      out += ch;
      continue;
    }
    // Try the base letter (e.g. "ă" -> "a"); otherwise drop the character.
    const base = ch.normalize("NFKD").replace(/[̀-ͯ]/g, "");
    if (base && [...base].every((c) => c.charCodeAt(0) < 0x7f)) out += base;
  }
  return out;
}

// Never break words with hyphens (titles like "Litera-ture" look wrong); wrap at spaces only.
Font.registerHyphenationCallback((word) => [word]);

/* ---------------------------------------------------------------------------
   Styles — same palette as the web app (navy + gold), high-contrast text.
   --------------------------------------------------------------------------- */
const C = {
  navy: "#1d2f4c",
  navyDark: "#131f33",
  gold: "#b77c14",
  goldSoft: "#fdf8eb",
  ink: "#1e293b",
  muted: "#475569",
  line: "#e2e8f0",
  soft: "#f8fafc",
  green: "#047857",
  greenSoft: "#ecfdf5",
  red: "#b91c1c",
  redSoft: "#fef2f2",
  amber: "#92400e",
  amberSoft: "#fffbeb",
  blue: "#1e40af",
  blueSoft: "#eff6ff",
};

const TONE: Record<string, { fg: string; bg: string }> = {
  success: { fg: C.green, bg: C.greenSoft },
  info: { fg: C.blue, bg: C.blueSoft },
  warning: { fg: C.amber, bg: C.amberSoft },
  danger: { fg: C.red, bg: C.redSoft },
  neutral: { fg: C.muted, bg: C.soft },
  brand: { fg: C.navy, bg: "#f1f5fb" },
};

const s = StyleSheet.create({
  page: { paddingTop: 54, paddingBottom: 64, paddingHorizontal: 50, fontFamily: "Helvetica", fontSize: 10, color: C.ink, lineHeight: 1.45 },
  runningHead: {
    position: "absolute",
    top: 22,
    left: 50,
    right: 50,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: C.muted,
  },
  footerRule: { position: "absolute", bottom: 40, left: 50, right: 50, borderTopWidth: 0.5, borderTopColor: C.line },
  footerLeft: { position: "absolute", top: 806, left: 50, fontSize: 8, color: C.muted, lineHeight: 1 },
  // Anchored from the top (A4 = 842pt tall): react-pdf does not draw a bottom-anchored
  // render() text when the page has a lineHeight.
  footerRight: { position: "absolute", top: 806, right: 50, fontSize: 8, color: C.muted, lineHeight: 1 },

  // cover block
  band: {
    backgroundColor: C.navy,
    color: "#ffffff",
    marginHorizontal: -50,
    marginTop: -54,
    paddingHorizontal: 50,
    paddingTop: 40,
    paddingBottom: 26,
  },
  brand: { fontSize: 9, letterSpacing: 1.5, color: "#edc65c", fontFamily: "Helvetica-Bold" },
  docType: { fontSize: 10, color: "#dfe8f5", marginTop: 4 },
  title: { fontFamily: "Times-Bold", fontSize: 21, lineHeight: 1.25, color: "#ffffff", marginTop: 14 },
  metaGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16 },
  metaItem: { width: "50%", marginBottom: 6, paddingRight: 10 },
  metaLabel: { fontSize: 7.5, color: "#c0d1ea", textTransform: "uppercase", letterSpacing: 0.6 },
  metaValue: { fontSize: 9.5, color: "#ffffff", marginTop: 1 },

  // headings
  h2: { fontFamily: "Times-Bold", fontSize: 15, color: C.navy, marginTop: 22, marginBottom: 4 },
  h2Rule: { height: 2, width: 36, backgroundColor: C.gold, marginBottom: 10 },
  intro: { color: C.muted, marginBottom: 10 },

  // overview
  overview: { flexDirection: "row", marginTop: 18 },
  scoreBox: { width: 128, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 12, alignItems: "center", marginRight: 16 },
  scoreNum: { fontFamily: "Helvetica-Bold", fontSize: 34, color: C.navy, lineHeight: 1 },
  scoreOf: { fontSize: 9, color: C.muted, marginTop: 2 },
  pill: { fontSize: 8, fontFamily: "Helvetica-Bold", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, marginTop: 8 },
  summaryCol: { flex: 1 },
  summaryLabel: { fontFamily: "Helvetica-Bold", fontSize: 11, color: C.navy, marginBottom: 4 },
  stats: { flexDirection: "row", marginTop: 10 },
  stat: { flex: 1, backgroundColor: C.soft, borderRadius: 4, padding: 7, marginRight: 6 },
  statNum: { fontFamily: "Helvetica-Bold", fontSize: 13, color: C.ink },
  statLabel: { fontSize: 7.5, color: C.muted },

  // table
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 6, alignItems: "center" },
  th: { fontFamily: "Helvetica-Bold", fontSize: 8, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  colChapter: { width: "38%", paddingRight: 8 },
  colScore: { width: "22%", paddingRight: 8 },
  colRemarks: { width: "40%" },
  barTrack: { height: 5, backgroundColor: C.line, borderRadius: 3, marginTop: 3 },
  barFill: { height: 5, borderRadius: 3 },

  // items
  item: { borderLeftWidth: 3, paddingLeft: 10, paddingVertical: 5, marginBottom: 8 },
  itemHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginBottom: 2 },
  tag: { fontSize: 7.5, fontFamily: "Helvetica-Bold", paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 6, marginRight: 5 },
  chapterTag: { fontSize: 8, color: C.muted },
  itemTitle: { fontFamily: "Helvetica-Bold", fontSize: 10.5, color: C.ink },
  itemBody: { color: C.ink },
  evidence: { fontSize: 8.5, color: C.muted, fontFamily: "Helvetica-Oblique", marginTop: 2 },

  rec: { flexDirection: "row", marginBottom: 10 },
  recNum: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.navy,
    color: "#ffffff",
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    textAlign: "center",
    paddingTop: 5,
    marginRight: 9,
  },
  recBody: { flex: 1 },
  label: { fontFamily: "Helvetica-Bold", color: C.navy },

  callout: { backgroundColor: C.goldSoft, borderRadius: 6, padding: 12, marginTop: 18 },
  empty: { color: C.muted, fontFamily: "Helvetica-Oblique" },
});

const WEAKNESS_TYPES: FindingType[] = ["weakness", "inconsistency"];
const IMPROVE_TYPES: FindingType[] = ["research_gap", "missing", "unclear"];
const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

function Heading({ children, intro }: { children: string; intro?: string }) {
  return (
    <View minPresenceAhead={80}>
      <Text style={s.h2}>{children}</Text>
      <View style={s.h2Rule} />
      {intro ? <Text style={s.intro}>{intro}</Text> : null}
    </View>
  );
}

function Tag({ text, tone }: { text: string; tone: string }) {
  const t = TONE[tone] ?? TONE.neutral;
  return <Text style={[s.tag, { color: t.fg, backgroundColor: t.bg }]}>{text.toUpperCase()}</Text>;
}

function FindingList({ items, accent }: { items: Finding[]; accent: string }) {
  if (!items.length) return <Text style={s.empty}>None identified in this analysis.</Text>;
  return (
    <View>
      {items.map((f) => (
        <View key={f.id} style={[s.item, { borderLeftColor: accent }]} wrap={false}>
          <View style={s.itemHead}>
            {f.finding_type !== "strength" && (
              <Tag
                text={`${f.severity} severity`}
                tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warning" : "neutral"}
              />
            )}
            {(IMPROVE_TYPES.includes(f.finding_type) || f.finding_type === "inconsistency") && (
              <Tag text={FINDING_TYPES[f.finding_type].label} tone="brand" />
            )}
            <Text style={s.chapterTag}>{pdfSafe(chapterById(f.chapter_id)?.name)}</Text>
          </View>
          <Text style={s.itemTitle}>{pdfSafe(f.title)}</Text>
          <Text style={s.itemBody}>{pdfSafe(f.description)}</Text>
          {f.evidence ? <Text style={s.evidence}>Evidence: {pdfSafe(f.evidence)}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function ReportDocument({ data }: { data: ReportPdfData }) {
  const { report, paper, student, scores, findings, recommendations } = data;
  const band = scoreBand(report.overall_score);
  const bandTone = TONE[band.tone] ?? TONE.neutral;
  const bySeverity = (a: Finding, b: Finding) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.chapter_id - b.chapter_id;
  const strengths = findings.filter((f) => f.finding_type === "strength").sort((a, b) => a.chapter_id - b.chapter_id);
  const weaknesses = findings.filter((f) => WEAKNESS_TYPES.includes(f.finding_type)).sort(bySeverity);
  const improvements = findings.filter((f) => IMPROVE_TYPES.includes(f.finding_type)).sort(bySeverity);
  const recs = [...recommendations].sort((a, b) => SEVERITY_ORDER[a.priority] - SEVERITY_ORDER[b.priority] || a.chapter_id - b.chapter_id);
  const done = recs.filter((r) => r.status === "completed").length;
  const scoreRows = CHAPTERS.map((c) => ({ chapter: c, row: scores.find((x) => x.chapter_id === c.id) })).filter((x) => x.row);
  const generated = formatDate(report.completed_at, true);
  const engine = report.engine === "ai" ? "Claude AI analysis" : "Offline rule-based analyzer";
  const researchType = RESEARCH_TYPES.find((r) => r.value === paper.research_type)?.label ?? paper.research_type;
  const shortTitle = pdfSafe(paper.title).length > 70 ? `${pdfSafe(paper.title).slice(0, 67)}...` : pdfSafe(paper.title);
  const highPriority = recs.filter((r) => r.priority === "high" && r.status !== "completed");

  return (
    <Document
      title={`Research Analysis Report - ${pdfSafe(paper.title)}`}
      author={pdfSafe(student.full_name)}
      creator={APP_NAME}
      producer={APP_NAME}
      subject="AI Research Analysis Report"
    >
      <Page size="A4" style={s.page}>
        <View
          style={s.runningHead}
          fixed
          render={({ pageNumber }) =>
            pageNumber > 1 ? (
              <>
                <Text>{APP_NAME} · Research Analysis Report</Text>
                <Text>{shortTitle}</Text>
              </>
            ) : null
          }
        />

        {/* Fixed elements come first so react-pdf repeats them on every page. */}
        <View style={s.footerRule} fixed />
        <Text style={s.footerLeft} fixed>
          Confidential · Prepared for {pdfSafe(student.full_name)}
        </Text>
        <Text style={s.footerRight} fixed render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />

        {/* Cover band */}
        <View style={s.band}>
          <Text style={s.brand}>{APP_NAME.toUpperCase()}</Text>
          <Text style={s.docType}>AI Research Analysis Report</Text>
          <Text style={s.title}>{pdfSafe(paper.title)}</Text>
          <View style={s.metaGrid}>
            {[
              ["Prepared for", student.full_name + (student.student_number ? ` (${student.student_number})` : "")],
              ["Program", student.program || "-"],
              ["Research category", paper.category],
              ["Research type · Academic year", `${researchType} · AY ${paper.academic_year}`],
              ["Report generated", generated],
              ["Analysis engine", engine],
            ].map(([label, value]) => (
              <View key={label} style={s.metaItem}>
                <Text style={s.metaLabel}>{label}</Text>
                <Text style={s.metaValue}>{pdfSafe(value)}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Overall assessment */}
        <View style={s.overview} wrap={false}>
          <View style={s.scoreBox}>
            <Text style={s.scoreNum}>{report.overall_score ?? "-"}</Text>
            <Text style={s.scoreOf}>out of 100</Text>
            <Text style={[s.pill, { color: bandTone.fg, backgroundColor: bandTone.bg }]}>{band.label.toUpperCase()}</Text>
          </View>
          <View style={s.summaryCol}>
            <Text style={s.summaryLabel}>Overall assessment</Text>
            <Text>{pdfSafe(report.summary) || "No summary was produced for this report."}</Text>
            <View style={s.stats}>
              {[
                [strengths.length, "Strengths"],
                [weaknesses.length, "Weaknesses"],
                [improvements.length, "Areas to improve"],
                [`${done}/${recs.length}`, "Suggestions done"],
              ].map(([n, label]) => (
                <View key={String(label)} style={s.stat}>
                  <Text style={s.statNum}>{n}</Text>
                  <Text style={s.statLabel}>{label}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Chapter scores */}
        <Heading intro="How each chapter compares with what a defense panel usually expects.">Chapter-by-chapter scores</Heading>
        <View style={[s.tr, { paddingTop: 0 }]}>
          <Text style={[s.th, s.colChapter]}>Chapter</Text>
          <Text style={[s.th, s.colScore]}>Score</Text>
          <Text style={[s.th, s.colRemarks]}>Remarks</Text>
        </View>
        {scoreRows.map(({ chapter, row }) => {
          const b = scoreBand(row!.score);
          const t = TONE[b.tone] ?? TONE.neutral;
          return (
            <View key={chapter.id} style={s.tr} wrap={false}>
              <Text style={[s.colChapter, { fontFamily: "Helvetica-Bold" }]}>{pdfSafe(chapter.name)}</Text>
              <View style={s.colScore}>
                <Text>
                  <Text style={{ fontFamily: "Helvetica-Bold" }}>{row!.detected ? row!.score : "-"}</Text>
                  <Text style={{ color: C.muted }}>{row!.detected ? `  ${b.label}` : "  Not found"}</Text>
                </Text>
                <View style={s.barTrack}>
                  <View style={[s.barFill, { width: `${row!.detected ? row!.score : 0}%`, backgroundColor: t.fg }]} />
                </View>
              </View>
              <Text style={[s.colRemarks, { color: C.muted }]}>{pdfSafe(row!.remarks) || "-"}</Text>
            </View>
          );
        })}

        <Heading intro="What the paper already does well. Keep these intact when revising and mention them confidently during the defense.">
          Strengths
        </Heading>
        <FindingList items={strengths} accent={C.green} />

        <Heading intro="Problems a panel is likely to question, ordered from most to least serious.">Weaknesses</Heading>
        <FindingList items={weaknesses} accent={C.red} />

        <Heading intro="Research gaps, missing explanations and unclear statements to clarify or expand.">Areas for improvement</Heading>
        <FindingList items={improvements} accent={C.gold} />

        <Heading intro="Concrete revisions, ordered by priority. Each one states what to change and why it matters.">
          Specific suggestions
        </Heading>
        {recs.length === 0 ? (
          <Text style={s.empty}>No suggestions were produced for this report.</Text>
        ) : (
          recs.map((r, i) => {
            const p = PRIORITIES[r.priority];
            const st = REC_STATUSES[r.status];
            return (
              <View key={r.id} style={s.rec} wrap={false}>
                <Text style={s.recNum}>{i + 1}</Text>
                <View style={s.recBody}>
                  <View style={s.itemHead}>
                    <Tag text={p.label} tone={p.tone} />
                    <Tag text={st.label} tone={st.tone} />
                    <Text style={s.chapterTag}>{pdfSafe(chapterById(r.chapter_id)?.name)}</Text>
                  </View>
                  <Text style={s.itemTitle}>{pdfSafe(r.title)}</Text>
                  <Text style={s.itemBody}>
                    <Text style={s.label}>What to do: </Text>
                    {pdfSafe(r.suggestion)}
                  </Text>
                  <Text style={[s.itemBody, { color: C.muted, marginTop: 2 }]}>
                    <Text style={[s.label, { color: C.muted }]}>Why it matters: </Text>
                    {pdfSafe(r.rationale)}
                  </Text>
                </View>
              </View>
            );
          })
        )}

        <View style={s.callout} wrap={false}>
          <Text style={[s.label, { marginBottom: 4 }]}>Suggested next steps</Text>
          <Text>
            {highPriority.length
              ? `1. Address the ${highPriority.length} high-priority suggestion${highPriority.length === 1 ? "" : "s"} first (${highPriority
                  .slice(0, 3)
                  .map((r) => pdfSafe(r.title))
                  .join("; ")}${highPriority.length > 3 ? "; ..." : ""}).`
              : "1. All high-priority suggestions are completed. Continue with the medium-priority items."}
          </Text>
          <Text>2. Discuss major revisions with your research adviser before changing your methodology or results.</Text>
          <Text>3. Re-upload the revised paper and run a new analysis to track your improvement.</Text>
          <Text>4. Practice with the virtual panel, focusing on the weaknesses listed in this report.</Text>
        </View>
        <Text style={{ fontSize: 8, color: C.muted, marginTop: 12 }}>
          This report was generated automatically by {APP_NAME} ({engine}) as a learning aid. It supports, but does not replace, the
          judgment of your adviser and defense panel.
        </Text>
      </Page>
    </Document>
  );
}

export function renderReportPdf(data: ReportPdfData): Promise<Buffer> {
  return renderToBuffer(<ReportDocument data={data} />);
}
