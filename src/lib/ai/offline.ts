import "server-only";
/**
 * Offline analyzer — a transparent, rule-based fallback used when no Claude API key is
 * configured (or the AI service is switched off / unavailable). It checks each chapter for
 * the elements a defense panel expects, and grounds questions, evaluations, and sample
 * answers in sentences taken from the student's own paper.
 */
import { splitChapters, type ChapterTexts } from "./chapters";
import type { AnalysisResult, EvaluationResult, FollowUpResult, QuestionsResult } from "./schemas";
import type { Difficulty } from "@/lib/types";
import { clamp } from "@/lib/utils";

type SectionKey = "introduction" | "literature" | "methodology" | "results" | "conclusions";
type Finding = AnalysisResult["findings"][number];
type Rec = AnalysisResult["recommendations"][number];

interface Check {
  label: string;
  pattern: RegExp;
  severity: "low" | "medium" | "high";
  missingType: "missing" | "weakness" | "research_gap";
  suggestion: string;
  rationale: string;
}

const CHECKS: Record<SectionKey, Check[]> = {
  introduction: [
    {
      label: "Background of the study",
      pattern: /background of the (study|research)|rationale|introduction/i,
      severity: "medium",
      missingType: "missing",
      suggestion: "Add a clear Background of the Study that moves from the general context to the specific problem and its local setting.",
      rationale: "Panels expect the introduction to establish why the problem matters before stating the objectives.",
    },
    {
      label: "Statement of the problem / objectives",
      pattern: /statement of the problem|objectives? of the (study|research)|general objective|specific objectives?|research questions?/i,
      severity: "high",
      missingType: "missing",
      suggestion: "State the general problem and number the specific questions or objectives so each can be traced to a result in Chapter 4.",
      rationale: "Every later chapter is evaluated against the objectives; without them the study has no measurable target.",
    },
    {
      label: "Significance of the study",
      pattern: /significance of the (study|research)|beneficiar/i,
      severity: "medium",
      missingType: "missing",
      suggestion: "Add a Significance of the Study section naming each beneficiary and how they benefit.",
      rationale: "Panels commonly ask who benefits from the study and why it is worth doing.",
    },
    {
      label: "Scope and limitations",
      pattern: /scope and (limitation|delimitation)s?|delimitation|limitations? of the (study|research)/i,
      severity: "medium",
      missingType: "missing",
      suggestion: "Define the scope (who, what, where, when) and the limitations of the study explicitly.",
      rationale: "Clear boundaries protect the study from questions about issues it never intended to cover.",
    },
    {
      label: "Conceptual or theoretical framework",
      pattern: /conceptual framework|theoretical framework|research paradigm|input[- ]process[- ]output|\bIPO\b/i,
      severity: "medium",
      missingType: "weakness",
      suggestion: "Present a theoretical/conceptual framework (e.g., an IPO model) and explain how it guides the study.",
      rationale: "The framework shows how variables relate and justifies the design of the study.",
    },
    {
      label: "Definition of terms",
      pattern: /definition of terms|operational definition/i,
      severity: "low",
      missingType: "missing",
      suggestion: "Add a Definition of Terms giving operational meanings for key terms and acronyms.",
      rationale: "Operational definitions prevent ambiguity when key terms are discussed during the defense.",
    },
  ],
  literature: [
    {
      label: "Foreign and local literature/studies",
      pattern: /foreign|local|international|philippine/i,
      severity: "low",
      missingType: "weakness",
      suggestion: "Organize the review into foreign and local literature and studies, and cite recent works for each.",
      rationale: "Most panels expect both international and local evidence to situate the study.",
    },
    {
      label: "Synthesis of the reviewed works",
      pattern: /synthesis|in summary|summari[sz]ing|taken together/i,
      severity: "medium",
      missingType: "weakness",
      suggestion: "End the chapter with a Synthesis that compares the reviewed works and shows how they relate to your study.",
      rationale: "A list of summaries without synthesis does not show how the literature supports your study.",
    },
    {
      label: "Explicit research gap",
      pattern: /research gap|\bgap\b|has not been|have not been|limited studies|few studies|no stud(y|ies)|lack of (studies|research)/i,
      severity: "high",
      missingType: "research_gap",
      suggestion: "State the research gap explicitly: what previous studies did not address and how your study fills it.",
      rationale: "\"What is the gap your study fills?\" is one of the most common defense questions.",
    },
  ],
  methodology: [
    {
      label: "Research design",
      pattern: /research design|descriptive|quantitative|qualitative|mixed[- ]method|developmental|experimental|agile|waterfall|sdlc|prototyp/i,
      severity: "high",
      missingType: "missing",
      suggestion: "Name the research design (or development methodology) and justify why it fits your objectives.",
      rationale: "The panel will ask why this design was chosen over alternatives.",
    },
    {
      label: "Respondents / participants and sampling",
      pattern: /respondents?|participants?|sampl(e|ing)|population|slovin/i,
      severity: "high",
      missingType: "missing",
      suggestion: "Describe the population, the sample size, and the sampling technique, and show how the sample size was computed.",
      rationale: "Sampling determines whether the results can be generalized.",
    },
    {
      label: "Research instrument",
      pattern: /instrument|questionnaire|survey|interview guide|likert|checklist|iso[ /]?(iec)?\s?25010|evaluation tool/i,
      severity: "high",
      missingType: "missing",
      suggestion: "Describe the research instrument, its parts, and its rating scale; attach it in the appendices.",
      rationale: "The quality of your data depends on the instrument used to collect it.",
    },
    {
      label: "Validity and reliability",
      pattern: /validit|reliabilit|cronbach|pilot test|pre-?test|validated by/i,
      severity: "high",
      missingType: "missing",
      suggestion: "Explain how the instrument was validated (e.g., expert validation) and tested for reliability (e.g., Cronbach's alpha from a pilot test).",
      rationale: "Panels routinely ask how you know your instrument measures what it claims to measure.",
    },
    {
      label: "Data gathering procedure",
      pattern: /data gathering|data collection|procedure/i,
      severity: "medium",
      missingType: "missing",
      suggestion: "Add a step-by-step Data Gathering Procedure, including permissions secured and how the instrument was administered.",
      rationale: "A clear procedure makes the study replicable.",
    },
    {
      label: "Statistical treatment / data analysis",
      pattern: /statistical treatment|statistic|weighted mean|percentage|frequency|t-?test|anova|chi-?square|pearson|thematic analysis|data analysis/i,
      severity: "high",
      missingType: "missing",
      suggestion: "Specify the statistical tools (with formulas and interpretation scales) for each specific objective.",
      rationale: "Each objective must be matched with an appropriate method of analysis.",
    },
    {
      label: "Ethical considerations",
      pattern: /ethic|informed consent|confidential|data privacy|ra 10173/i,
      severity: "medium",
      missingType: "missing",
      suggestion: "Add Ethical Considerations: informed consent, confidentiality, and compliance with the Data Privacy Act (RA 10173).",
      rationale: "Research involving people must show how participants were protected.",
    },
  ],
  results: [
    {
      label: "Presentation of data in tables/figures",
      pattern: /table\s*\d|figure\s*\d/i,
      severity: "medium",
      missingType: "weakness",
      suggestion: "Present results in numbered tables or figures, each followed by its analysis and interpretation.",
      rationale: "Tables make results easy for the panel to verify.",
    },
    {
      label: "Interpretation of results",
      pattern: /implies|indicates|shows that|reveals|interpret|this means|suggests that/i,
      severity: "high",
      missingType: "weakness",
      suggestion: "After each table, explain what the numbers mean (interpretation), not just what they are.",
      rationale: "Restating figures without interpretation is one of the most common Chapter 4 weaknesses.",
    },
    {
      label: "Discussion linked to literature",
      pattern: /consistent with|in line with|supported by|contrary to|similar to the (study|findings)|according to/i,
      severity: "medium",
      missingType: "weakness",
      suggestion: "Compare your findings with the studies in Chapter 2 (agreements and disagreements).",
      rationale: "Linking results to the literature shows the contribution of your study.",
    },
  ],
  conclusions: [
    {
      label: "Summary of findings",
      pattern: /summary of (the )?findings|summary/i,
      severity: "medium",
      missingType: "missing",
      suggestion: "Summarize the findings per specific objective, in the same order as the statement of the problem.",
      rationale: "This makes it easy to verify that every objective was answered.",
    },
    {
      label: "Conclusions",
      pattern: /conclusions?|concluded/i,
      severity: "high",
      missingType: "missing",
      suggestion: "Write one conclusion per objective, based only on your findings.",
      rationale: "Conclusions that go beyond the data are easily challenged by the panel.",
    },
    {
      label: "Recommendations",
      pattern: /recommendations?|recommended|future (research|researchers|studies)/i,
      severity: "medium",
      missingType: "missing",
      suggestion: "Give specific recommendations for each beneficiary and for future researchers, derived from your conclusions.",
      rationale: "Recommendations should follow from the conclusions, not be generic.",
    },
  ],
};

const MIN_WORDS: Record<SectionKey, number> = {
  introduction: 700,
  literature: 1200,
  methodology: 800,
  results: 900,
  conclusions: 350,
};

const VAGUE = /\b(etc\.?|and so on|many|very|a lot|some people|things|stuff|really|basically|obviously|it is said)\b/gi;

function words(text: string) {
  return text.split(/\s+/).filter(Boolean);
}

export function sentences(text: string) {
  return text
    .replace(/\n+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9“"(])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25 && s.length < 600);
}

function snippet(s: string, max = 220) {
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

const STOP = new Set(
  "the a an and or of to in on for with by is are was were be been this that these those as at from it its your you our their they we i what how why which who whom when where does do did can could would should will shall may might about into than then there here not no yes also such per each other more most less least very study research chapter paper section table figure methodology result results data based using used use one two three".split(
    " ",
  ),
);

export function keywords(text: string) {
  return (text.toLowerCase().match(/[a-z][a-z-]{2,}/g) ?? []).filter((w) => !STOP.has(w));
}

/** Counts numbered objectives in Chapter 1 and numbered conclusions in Chapter 5. */
function countNumbered(text: string, heading: RegExp) {
  const idx = text.search(heading);
  if (idx < 0) return 0;
  const block = text.slice(idx, idx + 4000);
  const items = block.match(/(^|\n)\s*(\d{1,2}[.)]|[a-h][.)])\s+\S/g);
  return items ? items.length : 0;
}

export function analyzeOffline(paperText: string): AnalysisResult {
  const { chapters, detected } = splitChapters(paperText);
  const findings: Finding[] = [];
  const recommendations: Rec[] = [];
  const chapterScores: AnalysisResult["chapters"] = [];
  let ref = 0;
  const nextRef = () => `F${++ref}`;
  const anyDetected = Object.values(detected).some(Boolean);

  (Object.keys(CHECKS) as SectionKey[]).forEach((key) => {
    // When headings cannot be detected, evaluate the whole paper for every chapter.
    const text = anyDetected ? chapters[key] : paperText;
    const present = anyDetected ? detected[key] : paperText.length > 0;
    if (!present) {
      const r = nextRef();
      findings.push({
        ref: r,
        chapter: key,
        type: "missing",
        severity: "high",
        title: `${labelFor(key)} was not found`,
        description: `The analyzer could not find a ${labelFor(key)} section. If it exists, make sure it starts with a clear chapter heading (e.g., "CHAPTER ${romanFor(key)}").`,
        evidence: "",
      });
      recommendations.push({
        finding_ref: r,
        chapter: key,
        title: `Add or clearly label ${labelFor(key)}`,
        suggestion: `Write the ${labelFor(key)} chapter (or fix its heading) following your institution's format.`,
        rationale: "A complete five-chapter structure is expected before the final defense.",
        priority: "high",
      });
      chapterScores.push({ chapter: key, detected: false, score: 0, remarks: "Chapter not detected in the document." });
      return;
    }

    const checks = CHECKS[key];
    const passed = checks.filter((c) => c.pattern.test(text));
    const failed = checks.filter((c) => !c.pattern.test(text));
    const wc = words(text).length;
    const lengthFactor = Math.min(1, wc / MIN_WORDS[key]);
    let score = 35 + 50 * (passed.length / checks.length) + 15 * lengthFactor;

    failed.forEach((c) => {
      const r = nextRef();
      findings.push({
        ref: r,
        chapter: key,
        type: c.missingType,
        severity: c.severity,
        title: c.missingType === "research_gap" ? "Research gap is not stated explicitly" : `${c.label} is missing or unclear`,
        description: `${labelFor(key)} does not appear to include: ${c.label.toLowerCase()}. ${c.rationale}`,
        evidence: "",
      });
      recommendations.push({
        finding_ref: r,
        chapter: key,
        title: c.label,
        suggestion: c.suggestion,
        rationale: c.rationale,
        priority: c.severity,
      });
    });

    if (wc < MIN_WORDS[key] * 0.6) {
      const r = nextRef();
      findings.push({
        ref: r,
        chapter: key,
        type: "weakness",
        severity: "medium",
        title: `${labelFor(key)} is brief (${wc.toLocaleString()} words)`,
        description: `This chapter is shorter than typical (${MIN_WORDS[key].toLocaleString()}+ words), which may indicate thin explanations.`,
        evidence: "",
      });
      recommendations.push({
        finding_ref: r,
        chapter: key,
        title: `Expand ${labelFor(key)}`,
        suggestion: "Expand the discussion with explanations, justifications, and supporting citations.",
        rationale: "Short chapters often leave the panel with unanswered questions.",
        priority: "medium",
      });
    }

    if (passed.length >= Math.ceil(checks.length * 0.6)) {
      findings.push({
        ref: nextRef(),
        chapter: key,
        type: "strength",
        severity: "low",
        title: `${labelFor(key)} covers the expected elements`,
        description: `Includes ${passed
          .slice(0, 4)
          .map((p) => p.label.toLowerCase())
          .join(", ")}.`,
        evidence: "",
      });
    }

    // Unclear statements: very long sentences and vague wording
    const longOnes = sentences(text).filter((s) => words(s).length > 50).slice(0, 2);
    longOnes.forEach((s) => {
      findings.push({
        ref: nextRef(),
        chapter: key,
        type: "unclear",
        severity: "low",
        title: "Overly long sentence",
        description: "This sentence has more than 50 words, which makes it hard to follow when read or presented.",
        evidence: snippet(s),
      });
    });
    const vague = text.match(VAGUE) ?? [];
    if (vague.length >= 6) {
      const r = nextRef();
      findings.push({
        ref: r,
        chapter: key,
        type: "unclear",
        severity: "low",
        title: "Vague wording",
        description: `Words such as "${[...new Set(vague.map((v) => v.toLowerCase()))].slice(0, 4).join('", "')}" appear ${vague.length} times. Academic writing should be precise.`,
        evidence: "",
      });
      recommendations.push({
        finding_ref: r,
        chapter: key,
        title: "Replace vague wording",
        suggestion: "Replace vague terms with specific quantities, names, or examples.",
        rationale: "Precise statements are easier to defend.",
        priority: "low",
      });
      score -= 4;
    }

    if (key === "literature") {
      const citations = (text.match(/\(([A-Z][A-Za-z'-]+[^()]{0,40}),?\s(19|20)\d{2}[a-z]?\)|\b[A-Z][A-Za-z'-]+(?:\s(?:and|&)\s[A-Z][A-Za-z'-]+|\set al\.)?\s\((19|20)\d{2}[a-z]?\)|\[\d{1,3}\]/g) ?? []).length;
      const years = (text.match(/\b(19|20)\d{2}\b/g) ?? []).map(Number);
      const recent = years.filter((y) => y >= new Date().getFullYear() - 10).length;
      if (citations < 10) {
        const r = nextRef();
        findings.push({
          ref: r,
          chapter: key,
          type: "weakness",
          severity: "medium",
          title: "Few in-text citations",
          description: `${citations === 0 ? "No in-text citations were detected" : `Only ${citations} in-text citation${citations === 1 ? " was" : "s were"} detected`}. A review of related literature should be well supported.`,
          evidence: "",
        });
        recommendations.push({
          finding_ref: r,
          chapter: key,
          title: "Cite more related studies",
          suggestion: "Add and properly cite more related literature and studies (APA format), especially from the last 5–10 years.",
          rationale: "Claims in the review must be traceable to sources.",
          priority: "medium",
        });
        score -= 5;
      }
      if (years.length > 5 && recent / years.length < 0.5) {
        const r = nextRef();
        findings.push({
          ref: r,
          chapter: key,
          type: "weakness",
          severity: "medium",
          title: "Many sources are older than 10 years",
          description: `Only ${Math.round((recent / years.length) * 100)}% of the years cited are from the last 10 years.`,
          evidence: "",
        });
        recommendations.push({
          finding_ref: r,
          chapter: key,
          title: "Update the sources",
          suggestion: "Replace or supplement older sources with recent studies.",
          rationale: "Panels expect the review to reflect current knowledge.",
          priority: "medium",
        });
      }
    }

    chapterScores.push({
      chapter: key,
      detected: true,
      score: clamp(score, 0, 100),
      remarks: `${passed.length} of ${checks.length} expected elements found; about ${wc.toLocaleString()} words.`,
    });
  });

  // Cross-chapter consistency: objectives vs conclusions
  if (anyDetected && detected.introduction && detected.conclusions) {
    const objectives = countNumbered(chapters.introduction, /statement of the problem|specific objectives?|research questions?/i);
    const conclusions = countNumbered(chapters.conclusions, /conclusions?/i);
    if (objectives >= 2 && conclusions >= 1 && Math.abs(objectives - conclusions) >= 2) {
      const r = nextRef();
      findings.push({
        ref: r,
        chapter: "overall",
        type: "inconsistency",
        severity: "high",
        title: "Objectives and conclusions do not match",
        description: `Chapter 1 lists about ${objectives} numbered objectives/questions but Chapter 5 has about ${conclusions} numbered conclusions. Each objective should have a corresponding finding and conclusion.`,
        evidence: "",
      });
      recommendations.push({
        finding_ref: r,
        chapter: "overall",
        title: "Align objectives, findings, and conclusions",
        suggestion: "Create a one-to-one mapping: each specific objective → its result in Chapter 4 → its conclusion in Chapter 5.",
        rationale: "Panels check whether every objective was actually answered.",
        priority: "high",
      });
    } else if (objectives >= 2 && conclusions >= 2) {
      findings.push({
        ref: nextRef(),
        chapter: "overall",
        type: "strength",
        severity: "low",
        title: "Objectives and conclusions are aligned in number",
        description: `Chapter 1 and Chapter 5 have a similar number of numbered items (${objectives} and ${conclusions}).`,
        evidence: "",
      });
    }
  }
  if (!anyDetected) {
    findings.push({
      ref: nextRef(),
      chapter: "overall",
      type: "weakness",
      severity: "medium",
      title: "Chapter headings could not be detected",
      description: 'The document does not use recognizable chapter headings such as "CHAPTER I — INTRODUCTION", so it was analyzed as a whole.',
      evidence: "",
    });
  }

  const detectedScores = chapterScores.filter((c) => c.detected).map((c) => c.score);
  const overall = detectedScores.length
    ? clamp((detectedScores.reduce((a, b) => a + b, 0) / 5) * (anyDetected ? 1 : 0.9), 0, 100)
    : 0;
  const high = findings.filter((f) => f.severity === "high" && f.type !== "strength").length;

  const order = { high: 0, medium: 1, low: 2 } as const;
  recommendations.sort((a, b) => order[a.priority] - order[b.priority]);

  return {
    summary: `This report was produced by the built-in offline analyzer, which checks each chapter for the elements a defense panel expects. ` +
      `${chapterScores.filter((c) => c.detected).length} of 5 chapters were detected, with ${high} high-priority issue${high === 1 ? "" : "s"} ` +
      `and ${findings.filter((f) => f.type === "strength").length} strength${findings.filter((f) => f.type === "strength").length === 1 ? "" : "s"} identified. ` +
      `For deeper, content-aware feedback, an administrator can enable the Claude AI service.`,
    overall_score: overall,
    chapters: chapterScores,
    findings,
    recommendations,
  };
}

function labelFor(key: SectionKey) {
  return {
    introduction: "Chapter 1 (Introduction)",
    literature: "Chapter 2 (Review of Related Literature and Studies)",
    methodology: "Chapter 3 (Research Methodology)",
    results: "Chapter 4 (Results and Discussion)",
    conclusions: "Chapter 5 (Summary, Conclusions, and Recommendations)",
  }[key];
}
function romanFor(key: SectionKey) {
  return { introduction: "I", literature: "II", methodology: "III", results: "IV", conclusions: "V" }[key];
}

// ---------------------------------------------------------------------------
// Defense questions
// ---------------------------------------------------------------------------

const QUESTION_BANK: Record<Difficulty, { chapter: SectionKey | "overall"; focus: string; q: string }[]> = {
  easy: [
    { chapter: "introduction", focus: "Research overview", q: "In your own words, what is your study \"{title}\" about, and what problem does it address?" },
    { chapter: "introduction", focus: "Objectives", q: "What is the general objective of your study, and what are your specific objectives?" },
    { chapter: "introduction", focus: "Significance", q: "Who are the beneficiaries of your study, and how will each of them benefit?" },
    { chapter: "introduction", focus: "Scope", q: "What is the scope of your study, and what did you intentionally leave out?" },
    { chapter: "literature", focus: "Related studies", q: "Which related study influenced your work the most, and how is your study different from it?" },
    { chapter: "methodology", focus: "Respondents", q: "Who were your respondents or participants, and why were they the right people to involve?" },
    { chapter: "methodology", focus: "Research design", q: "What research design or development method did you use?" },
    { chapter: "results", focus: "Key findings", q: "What is the most important finding of your study?" },
    { chapter: "conclusions", focus: "Recommendations", q: "What is your main recommendation, and to whom is it addressed?" },
    { chapter: "introduction", focus: "Key terms", q: "How did you operationally define the key terms \"{term1}\" and \"{term2}\" in your study?" },
  ],
  moderate: [
    { chapter: "methodology", focus: "Design justification", q: "Why did you choose your research design over other possible designs? How does it fit your objectives?" },
    { chapter: "methodology", focus: "Sampling", q: "How did you determine your sample size, and what sampling technique did you use? Justify it." },
    { chapter: "methodology", focus: "Instrument", q: "Describe your research instrument. How was it constructed and validated?" },
    { chapter: "methodology", focus: "Statistical treatment", q: "What statistical tools did you use, and why are they appropriate for each of your objectives?" },
    { chapter: "results", focus: "Interpretation", q: "Walk us through one key result in Chapter 4. What does it mean, beyond the numbers?" },
    { chapter: "results", focus: "Linking to literature", q: "Do your findings agree or disagree with the studies you reviewed in Chapter 2? Give an example." },
    { chapter: "literature", focus: "Framework", q: "Explain your conceptual or theoretical framework and how it guided your study." },
    { chapter: "conclusions", focus: "Conclusions", q: "How do your conclusions follow from your findings? Pick one conclusion and trace it back to the data." },
    { chapter: "methodology", focus: "Data gathering", q: "Explain your data gathering procedure step by step. What permissions did you secure?" },
    { chapter: "results", focus: "Use of key concept", q: "Your paper mentions \"{term1}\". How did it affect your results?" },
  ],
  difficult: [
    { chapter: "literature", focus: "Research gap", q: "What exactly is the research gap your study fills? Convince the panel that it was not already addressed." },
    { chapter: "methodology", focus: "Validity & reliability", q: "How can you be sure your instrument is valid and reliable? What evidence do you have?" },
    { chapter: "methodology", focus: "Threats to validity", q: "What are the threats to the validity of your study, and how did you control them?" },
    { chapter: "results", focus: "Alternative explanations", q: "Could your results be explained by factors other than the ones you studied? How did you rule them out?" },
    { chapter: "results", focus: "Generalizability", q: "To what extent can your findings be generalized beyond your respondents and locale?" },
    { chapter: "conclusions", focus: "Contribution", q: "What is the original contribution of your study to the field? Why should the panel consider it significant?" },
    { chapter: "introduction", focus: "Limitations", q: "What is the biggest limitation of your study, and how does it affect your conclusions?" },
    { chapter: "overall", focus: "Consistency", q: "Show the panel how each specific objective in Chapter 1 is answered by a result in Chapter 4 and a conclusion in Chapter 5." },
    { chapter: "methodology", focus: "Ethics", q: "How did you protect your respondents' rights and data, and how did you comply with the Data Privacy Act?" },
    { chapter: "results", focus: "Critical claim", q: "Your paper states: \"{claim}\". What evidence supports this claim, and how strong is it?" },
  ],
};

function topTerms(text: string, n: number) {
  const counts = new Map<string, number>();
  const phrases = text.toLowerCase().match(/\b[a-z]{4,}(?:\s[a-z]{4,})?\b/g) ?? [];
  for (const p of phrases) {
    if (p.split(" ").some((w) => STOP.has(w) || w.length < 4)) continue;
    counts.set(p, (counts.get(p) ?? 0) + (p.includes(" ") ? 2 : 1));
  }
  const generic = new Set(["study", "research", "respondents", "table", "chapter", "data", "results", "researchers", "researcher", "students", "level", "following", "based", "using", "used", "also", "which", "their", "this study"]);
  return [...counts.entries()]
    .filter(([w]) => !generic.has(w))
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([w]) => w);
}

export function questionsOffline(
  paperText: string,
  opts: { title: string; difficulty: Difficulty; count: number; weakChapters: string[] },
): QuestionsResult {
  const bank = [...QUESTION_BANK[opts.difficulty]];
  // Questions about weak chapters first, then the rest
  bank.sort((a, b) => Number(opts.weakChapters.includes(b.chapter)) - Number(opts.weakChapters.includes(a.chapter)));
  const terms = topTerms(paperText, 6);
  const { chapters } = splitChapters(paperText);
  const claim =
    sentences(chapters.results || chapters.conclusions || paperText).find((s) => /significant|effective|improv|increas|reveal|show/i.test(s)) ??
    sentences(paperText)[0] ??
    "the results support the objectives";

  const fill = (q: string) =>
    q
      .replace("{title}", opts.title)
      .replace("{term1}", terms[0] ?? "your main variable")
      .replace("{term2}", terms[1] ?? "your second variable")
      .replace("{claim}", snippet(claim, 180));

  const picked: QuestionsResult["questions"] = [];
  const pools = [bank, ...(["easy", "moderate", "difficult"] as Difficulty[]).filter((d) => d !== opts.difficulty).map((d) => QUESTION_BANK[d])];
  for (const pool of pools) {
    for (const item of pool) {
      if (picked.length >= opts.count) break;
      const question = fill(item.q);
      if (!picked.some((p) => p.question === question)) picked.push({ chapter: item.chapter, focus_area: item.focus, question });
    }
  }
  return { questions: picked.slice(0, opts.count) };
}

// ---------------------------------------------------------------------------
// Answer evaluation
// ---------------------------------------------------------------------------

/** Finds the sentences in the paper most related to a question (simple keyword retrieval). */
export function relevantSentences(paperText: string, query: string, n = 4) {
  const q = new Set(keywords(query));
  return sentences(paperText)
    .map((s) => {
      const k = keywords(s);
      const hits = k.filter((w) => q.has(w)).length;
      return { s, score: hits / Math.sqrt(k.length + 1) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.s);
}

export function evaluateOffline(
  paperText: string,
  opts: { question: string; answer: string; difficulty: Difficulty },
): EvaluationResult {
  const answerWords = words(opts.answer);
  const aKeys = keywords(opts.answer);
  const qKeys = new Set(keywords(opts.question));
  const support = relevantSentences(paperText, opts.question, 5);
  const supportKeys = new Set(keywords(support.join(" ")));
  const paperKeys = new Set(keywords(paperText.slice(0, 400_000)));

  const qCoverage = qKeys.size ? [...qKeys].filter((k) => aKeys.includes(k)).length / qKeys.size : 0.5;
  const supportCoverage = supportKeys.size ? [...new Set(aKeys)].filter((k) => supportKeys.has(k)).length / Math.min(25, supportKeys.size) : 0;
  const grounded = aKeys.length ? aKeys.filter((k) => paperKeys.has(k)).length / aKeys.length : 0;

  const target = { easy: 50, moderate: 80, difficult: 110 }[opts.difficulty];
  const lengthRatio = Math.min(1.2, answerWords.length / target);
  const sents = sentences(opts.answer + " ");
  const avgLen = sents.length ? answerWords.length / sents.length : answerWords.length;
  const hasStructure = /\b(first|second|third|because|therefore|for example|specifically|in our study|we used|our results)\b/i.test(opts.answer);

  const relevance = clamp(6 + 19 * Math.min(1, qCoverage * 1.4 + supportCoverage * 0.6), 0, 25);
  const accuracy = clamp(5 + 20 * Math.min(1, grounded * 0.7 + supportCoverage * 1.2), 0, 25);
  const clarity = clamp(
    (avgLen > 8 && avgLen < 32 ? 17 : 11) + (hasStructure ? 5 : 0) + (answerWords.length >= 15 ? 3 : 0),
    0,
    25,
  );
  const completeness = clamp(4 + 21 * Math.min(1, lengthRatio * 0.75 + supportCoverage * 0.5), 0, 25);
  const scale = answerWords.length < 6 ? 0.4 : 1;
  const s = {
    relevance: clamp(relevance * scale, 0, 25),
    accuracy: clamp(accuracy * scale, 0, 25),
    clarity: clamp(clarity * scale, 0, 25),
    completeness: clamp(completeness * scale, 0, 25),
  };
  const total = s.relevance + s.accuracy + s.clarity + s.completeness;

  const missing: string[] = [];
  const missedTerms = [...supportKeys].filter((k) => !aKeys.includes(k) && k.length > 5).slice(0, 5);
  if (missedTerms.length) missing.push(`Key ideas from your paper you did not mention: ${missedTerms.join(", ")}.`);
  if (lengthRatio < 0.6) missing.push(`Your answer is short (${answerWords.length} words); panels expect around ${target}+ words at this level.`);
  if (!hasStructure) missing.push("Add reasons or examples (\"because…\", \"for example…\") to support your statements.");
  if (qCoverage < 0.4) missing.push("Address the exact question asked — reuse its key terms in your answer.");

  const band = total >= 85 ? "excellent" : total >= 70 ? "good" : total >= 55 ? "fair" : "weak";
  const feedback = {
    excellent: "Excellent answer. You addressed the question directly and supported it with details from your paper. Deliver it with the same confidence during the defense.",
    good: "Good answer. You are on the right track; adding a few specific details from your paper (numbers, methods, or findings) would make it stronger.",
    fair: "Fair answer. The panel may find it incomplete. Anchor your response in what your paper actually did and found, and explain the reasons behind your choices.",
    weak: "This answer needs more work. Re-read the related section of your paper and practice explaining it in a structured way: claim → reason → evidence from your study.",
  }[band];

  const sample = support.length
    ? `Based on our paper: ${support.slice(0, 3).map((x) => snippet(x, 260)).join(" ")}`
    : "Restate the question, give your direct answer, explain the reason behind it, and cite the specific part of your paper (method, table, or finding) that supports it.";

  return {
    ...s,
    explanation: `Relevance reflects how much of the question you addressed (${Math.round(qCoverage * 100)}% of its key terms). ` +
      `Accuracy reflects how closely your answer matches the content of your paper. Clarity considers sentence length and structure. ` +
      `Completeness compares the depth of your answer with what is expected for a ${opts.difficulty} question.`,
    missing_points: missing.join("\n"),
    feedback,
    suggested_improvement:
      "Use a clear structure: (1) answer directly in one sentence, (2) explain why, (3) support it with specific evidence from your paper, (4) connect it back to your objectives.",
    sample_answer: sample,
  };
}

export function followUpOffline(paperText: string, opts: { question: string; answer: string }): FollowUpResult {
  const answerKeys = keywords(opts.answer);
  const freq = new Map<string, number>();
  answerKeys.filter((k) => k.length > 5).forEach((k) => freq.set(k, (freq.get(k) ?? 0) + 1));
  const term = [...freq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const support = relevantSentences(paperText, opts.question, 1)[0];
  if (term) {
    return {
      question: `You mentioned "${term}". Can you explain more specifically how it applies to your study, and what evidence in your paper supports it?`,
      focus_area: "Elaboration",
    };
  }
  if (support) {
    return {
      question: `Your paper states: "${snippet(support, 160)}" How does this support the answer you just gave?`,
      focus_area: "Evidence",
    };
  }
  return { question: "Can you give a concrete example from your study to support your previous answer?", focus_area: "Evidence" };
}

export type { ChapterTexts };
