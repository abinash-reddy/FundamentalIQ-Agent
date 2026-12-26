import { IBM_Plex_Mono, Instrument_Sans, Newsreader, Noto_Sans_Devanagari, Noto_Sans_Telugu, Noto_Serif_Devanagari, Noto_Serif_Telugu } from "next/font/google";
import type { Locale } from "@/lib/ai/schema";

const sans = Instrument_Sans({ subsets: ["latin"], variable: "--f-sans", display: "swap" });
const serif = Newsreader({ subsets: ["latin"], variable: "--f-serif", display: "swap", weight: ["400", "500"] });
const mono = IBM_Plex_Mono({ subsets: ["latin"], variable: "--f-mono", display: "swap", weight: ["400", "500"], preload: false });
const hiSans = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--f-indic-sans", display: "swap", preload: false });
const hiSerif = Noto_Serif_Devanagari({ subsets: ["devanagari"], variable: "--f-indic-serif", display: "swap", preload: false });
const teSans = Noto_Sans_Telugu({ subsets: ["telugu"], variable: "--f-indic-sans", display: "swap", preload: false });
const teSerif = Noto_Serif_Telugu({ subsets: ["telugu"], variable: "--f-indic-serif", display: "swap", preload: false });

const extra: Record<Locale, string> = { en: "", hi: `${hiSans.variable} ${hiSerif.variable}`, te: `${teSans.variable} ${teSerif.variable}` };
export const fontClass = (l: Locale) => `${sans.variable} ${serif.variable} ${mono.variable} ${extra[l]}`;
