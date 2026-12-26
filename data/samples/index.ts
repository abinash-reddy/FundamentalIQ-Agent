import type { Dataset } from "@/lib/finance/types";
import { buildSample, deriveBank, deriveGeneral, type Row } from "./build";

const row = (keys: string, ...v: number[]): Row => Object.fromEntries(keys.split(" ").map((k, i) => [k, v[i]]));
const G = "revenue costOfRevenue operatingExpenses depreciation otherIncome financeCost exceptionalItems tax sharesOutstanding totalAssets currentAssets currentLiabilities equityOwners nonControllingInterest shortTermDebt longTermDebt leaseLiabilities cash currentInvestments operatingCashFlow investingCashFlow financingCashFlow capex";
const B = "revenue netInterestIncome otherIncome operatingExpenses provisions tax sharesOutstanding totalAssets equityOwners nonControllingInterest cash deposits advances grossNpa netNpa capitalAdequacy casa operatingCashFlow investingCashFlow financingCashFlow";

const forge = buildSample({
  company: {
    symbol: "DEMO-FORGE", name: "Aranyak Demo Forgings Ltd", exchange: "SAMPLE", isin: null, sector: "Industrial manufacturing",
    profile: "general", isSample: true, currency: "INR",
    description: "Fictional manufacturer of forged axles, gears and castings for trucks and farm equipment, sold to vehicle makers and through a spare-parts network.",
  },
  years: {
    FY2022: row(G, 2140, 1412, 588, 118, 21, 92, -34, -20, 12, 2890, 1120, 842, 1040, 18, 285, 560, 42, 74, 30, 118, -142, 12, 131),
    FY2023: row(G, 2486, 1604, 631, 126, 24, 88, 0, 16, 12, 3010, 1205, 861, 1081, 20, 262, 531, 40, 82, 35, 196, -118, -70, 124),
    FY2024: row(G, 2874, 1810, 692, 134, 28, 79, 0, 47, 12, 3185, 1318, 884, 1207, 22, 238, 468, 38, 101, 52, 271, -149, -103, 156),
    FY2025: row(G, 3215, 1996, 761, 146, 33, 68, 0, 70, 12, 3398, 1436, 902, 1396, 25, 214, 396, 45, 128, 74, 324, -178, -119, 187),
    FY2026: row(G, 3698, 2278, 862, 161, 38, 61, 12, 97, 12, 3712, 1602, 948, 1662, 28, 196, 338, 52, 163, 96, 387, -221, -131, 236),
  },
  quarterYears: ["FY2025", "FY2026"],
  weights: { revenue: [0.23, 0.242, 0.254], costOfRevenue: [0.234, 0.243, 0.252], operatingExpenses: [0.238, 0.247, 0.253], exceptionalItems: [0, 1, 0], depreciation: [0.244, 0.248, 0.252], financeCost: [0.258, 0.252, 0.248] },
  missing: [{ metric: "leaseLiabilities", period: "FY2022", reason: "Not disclosed separately in this fictional year" }],
  prices: { "2022-03-31": 88, "2023-03-31": 104, "2024-03-28": 171, "2025-03-31": 246, "2026-03-31": 318, "2026-12-01": 342 },
  derive: deriveGeneral,
});

const cloud = buildSample({
  company: {
    symbol: "DEMO-CLOUD", name: "Nimbus Sample Infotech Ltd", exchange: "SAMPLE", isin: null, sector: "IT services",
    profile: "general", isSample: true, currency: "INR",
    description: "Fictional IT services company that builds and maintains software for insurers and retailers under multi-year contracts.",
  },
  years: {
    FY2022: row(G, 1820, 1160, 296, 52, 44, 9, 0, 87, 20, 1610, 1090, 338, 1168, 0, 12, 20, 62, 236, 310, 292, -121, -148, 48),
    FY2023: row(G, 2158, 1398, 349, 61, 47, 10, 0, 97, 20, 1835, 1236, 386, 1338, 0, 10, 16, 71, 271, 352, 318, -139, -144, 57),
    FY2024: row(G, 2391, 1571, 392, 69, 55, 11, 0, 101, 20, 2014, 1351, 402, 1494, 0, 8, 12, 78, 305, 401, 341, -152, -155, 61),
    FY2025: row(G, 2476, 1662, 418, 74, 61, 12, -138, 59, 20, 2061, 1372, 421, 1518, 0, 14, 10, 81, 288, 412, 296, -141, -172, 58),
    FY2026: row(G, 2719, 1794, 443, 79, 66, 12, 0, 115, 20, 2292, 1548, 447, 1715, 0, 9, 8, 84, 352, 486, 389, -168, -157, 66),
  },
  quarterYears: ["FY2025", "FY2026"],
  weights: { revenue: [0.246, 0.249, 0.247], costOfRevenue: [0.245, 0.248, 0.251], exceptionalItems: [0, 0, 1], tax: [0.42, 0.42, -0.24] },
  quarterOverrides: { Q1FY2026: { tax: 27.6 }, Q2FY2026: { tax: 28.4 }, Q3FY2026: { tax: 28.9 } },
  missing: [{ metric: "currentInvestments", period: "FY2023", reason: "Left out of this fictional filing" }],
  prices: { "2022-03-31": 262, "2023-03-31": 248, "2024-03-28": 341, "2025-03-31": 297, "2026-03-31": 372, "2026-12-01": 388 },
  derive: deriveGeneral,
});

const bank = buildSample({
  company: {
    symbol: "DEMO-BANK", name: "Kalpana Fictional Bank Ltd", exchange: "SAMPLE", isin: null, sector: "Private bank",
    profile: "bank", isSample: true, currency: "INR",
    description: "Fictional regional bank lending mainly to households and small businesses, funded by branch deposits.",
  },
  years: {
    FY2022: row(B, 4180, 1610, 412, 1016, 1184, -44, 60, 52400, 4310, 0, 3120, 41200, 33900, 6.8, 2.9, 14.1, 36.2, 640, -910, 480),
    FY2023: row(B, 4632, 1874, 438, 1112, 742, 116, 60, 57900, 4652, 0, 3390, 45800, 37800, 5.1, 1.9, 14.8, 37.5, 1120, -1310, 460),
    FY2024: row(B, 5388, 2216, 487, 1248, 486, 245, 60, 65200, 5376, 0, 3710, 51700, 43500, 3.6, 1.2, 15.6, 38.1, 1290, -1450, 480),
    FY2025: row(B, 6294, 2571, 541, 1402, 398, 331, 60, 74100, 6293, 0, 4180, 58900, 50200, 2.7, 0.8, 16.2, 37.4, 1510, -1620, 580),
    FY2026: row(B, 7106, 2894, 603, 1561, 441, 377, 60, 83600, 7323, 0, 4590, 66300, 57100, 2.3, 0.6, 16.5, 36.8, 1640, -1790, 560),
  },
  quarterYears: ["FY2025", "FY2026"],
  weights: { provisions: [0.27, 0.26, 0.24] },
  missing: [{ metric: "casa", period: "FY2023", reason: "Left out of this fictional filing" }],
  prices: { "2022-03-31": 61, "2023-03-31": 74, "2024-03-28": 118, "2025-03-31": 149, "2026-03-31": 176, "2026-12-01": 183 },
  derive: deriveBank,
});

export const SAMPLES: Dataset[] = [forge, cloud, bank];
export const getSample = (symbol: string) => SAMPLES.find((s) => s.symbol === symbol);
