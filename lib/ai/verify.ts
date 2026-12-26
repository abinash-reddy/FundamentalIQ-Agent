import { BUSINESS_ID, type Evidence } from "./evidence";
import { REQUIRED_SECTIONS, SECTIONS, type ReportBody, type SectionKey, type Statement } from "./schema";

export const TOKEN = /\{\{(fact|metric|period):([A-Za-z0-9_.-]+)\}\}/g;
export type Rejection = "digit" | "bad_token" | "unknown_evidence" | "uncited_token" | "number_word" | "recommendation" | "no_evidence" | "markup";
export type Problem = { section: SectionKey; index: number; code: Rejection; detail: string };

// JavaScript's \b only knows Latin letters, so word edges are written out for Hindi and Telugu.
const word = (list: string, tail = "(?![\\p{L}\\p{M}])") => new RegExp(`(?<![\\p{L}\\p{M}])(?:${list})${tail}`, "iu");

const NUMBER_WORDS = [
  word("hundreds?|thousands?|lakhs?|lacs?|crores?|millions?|billions?|trillions?|per ?cent|percentage points?|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|doubl(?:e|ed|ing)|tripl(?:e|ed|ing)|quadrupl(?:e|ed)|halved|one[- ](?:half|third|quarter|fifth)|two[- ]thirds|\\p{L}+fold"),
  word("सौ|हज़ार|हजार|लाख|करोड़|करोड़|अरब|प्रतिशत|फ़ीसदी|फीसदी|बीस|तीस|चालीस|पचास|साठ|सत्तर|अस्सी|नब्बे|दोगुन[ाीे]|दुगुन[ाीे]|तिगुन[ाीे]|आधा"),
  word("వంద|వేల|వెయ్యి|లక్ష|కోట్ల|కోటి|శాతం|ఇరవై|ముప్పై|నలభై|యాభై|అరవై|డెబ్బై|ఎనభై|తొంభై|రెట్టింపు|మూడు రెట్లు|సగానికి", ""),
  /[%₹$€£٪]/u,
];
const ADVICE = [
  word("buy|buying|sell|hold|accumulate|book profits?|strong buy|outperform|underperform|undervalued|overvalued|multibagger|target price|price target|fair value|intrinsic value|upside|should invest|recommend(?:ed|s|ing)? (?:to )?(?:invest|purchas)\\p{L}*|(?:good|great|attractive|safe) (?:investment|bet|entry point)|guaranteed|(?:share|stock) price (?:will|should|is likely to)|worth investing|exit the stock|add to (?:your )?portfolio"),
  word("ख़रीद(?:ें|ना|ने|िए|ो)|खरीद(?:ें|ना|ने|िए|ो)|बेच(?:ें|ना|ने|िए|ो)|होल्ड|निवेश कर(?:ें|ना चाहिए|ने की सलाह|िए)|लक्ष्य मूल्य|टारगेट प्राइस|मल्टीबैगर|अंडरवैल्यूड|ओवरवैल्यूड|गारंटी(?:ड)?|उचित मूल्य|मुनाफ़ा वसूली"),
  word("కొన(?:ండి|వచ్చు|ాలి)|కొనుగోలు చేయ|అమ్మ(?:ండి|వచ్చు|ాలి|ేయండి)|విక్రయించ(?:ండి|ాలి|వచ్చు)|హోల్డ్|పెట్టుబడి పెట్ట(?:ండి|ాలి|వచ్చు)|లక్ష్య ధర|టార్గెట్ ధర|మల్టీబ్యాగర్|గ్యారంటీ|హామీ ఇవ్వబడిన|సరసమైన విలువ", ""),
];

/** Models often cite "fact:ID" or "{{fact:ID}}" for ID. Only the wrapping is removed; an ID that does not exist is still rejected. */
export function tidyCitations(body: ReportBody, ev: Evidence): ReportBody {
  const tidy = (ids: string[]) => [...new Set(ids.map((id) => id.trim().replace(/^(?:\{\{)?(?:fact|metric|period):/, "").replace(/\}\}$/, "")))].filter((id) => !ev.periods.includes(id));
  return Object.fromEntries(SECTIONS.map((k) => [k, body[k].map((s) => ({ ...s, evidenceIds: tidy(s.evidenceIds) }))])) as ReportBody;
}

export function checkStatement(s: Statement, ev: Evidence): { code: Rejection; detail: string }[] {
  const out: { code: Rejection; detail: string }[] = [];
  const known = (id: string) => ev.facts.has(id) || ev.metrics.has(id) || (id === BUSINESS_ID && Boolean(ev.input.company.description));
  if (!s.evidenceIds.length) out.push({ code: "no_evidence", detail: "no evidence ids" });
  for (const id of s.evidenceIds) if (!known(id)) out.push({ code: "unknown_evidence", detail: id });
  const prose = s.text.replace(TOKEN, (_, kind: string, id: string) => {
    const exists = kind === "fact" ? ev.facts.has(id) : kind === "metric" ? ev.metrics.has(id) : ev.periods.includes(id);
    if (!exists) out.push({ code: "bad_token", detail: `${kind}:${id}` });
    else if (kind !== "period" && !s.evidenceIds.includes(id)) out.push({ code: "uncited_token", detail: id });
    return " ";
  });
  if (/[{}]/.test(prose)) out.push({ code: "bad_token", detail: "malformed token" });
  if (/[<>]|https?:/i.test(prose)) out.push({ code: "markup", detail: "markup or link" });
  // Compatibility folding exposes full-width, circled and superscript digits before the check.
  const plain = `${prose}\n${prose.normalize("NFKC")}`;
  const digit = /[\p{Nd}\p{No}\p{Nl}]/u.exec(plain);
  if (digit) out.push({ code: "digit", detail: digit[0] });
  const num = NUMBER_WORDS.map((r) => r.exec(plain)).find(Boolean);
  if (num) out.push({ code: "number_word", detail: num[0] });
  const adv = ADVICE.map((r) => r.exec(plain)).find(Boolean);
  if (adv) out.push({ code: "recommendation", detail: adv[0] });
  return out;
}

export function verifyReport(body: ReportBody, ev: Evidence): { problems: Problem[]; clean: ReportBody; complete: boolean } {
  const problems: Problem[] = [];
  const clean = {} as ReportBody;
  for (const section of SECTIONS)
    clean[section] = body[section].filter((s, index) => {
      const bad = checkStatement(s, ev);
      if (section === "businessOverview" && !s.evidenceIds.includes(BUSINESS_ID)) bad.push({ code: "no_evidence", detail: BUSINESS_ID });
      problems.push(...bad.map((b) => ({ section, index, ...b })));
      return bad.length === 0;
    });
  return { problems, clean, complete: REQUIRED_SECTIONS.every((k) => clean[k].length > 0) };
}
export const describeProblem = (p: Problem) => `${p.section}[${p.index}]: ${p.code} (${p.detail})`;
