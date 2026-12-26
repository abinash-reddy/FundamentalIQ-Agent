import type { Profile } from "@/lib/finance/types";

export type DirectoryEntry = {
  symbol: string; name: string; exchange: string; isin: string | null; sector: string; profile: Profile;
  verifiedOn: string; source: string; aliases?: string[];
};

/**
 * Identity only, never financial values. An ISIN is included only where a published NSE or AMFI document confirmed it;
 * the others stay null rather than being filled from memory.
 */
const NSE = "NSE circular";
const AMFI = "AMFI group-company list";
const PUBLIC = "Exchange symbol; ISIN not confirmed";
const on = "2026-12-26";
export const DIRECTORY: DirectoryEntry[] = [
  { symbol: "RELIANCE", name: "Reliance Industries", exchange: "NSE", isin: null, sector: "Oil, gas and conglomerate", profile: "general", verifiedOn: on, source: PUBLIC, aliases: ["RIL"] },
  { symbol: "TCS", name: "Tata Consultancy Services", exchange: "NSE", isin: null, sector: "IT services", profile: "general", verifiedOn: on, source: PUBLIC },
  { symbol: "INFY", name: "Infosys", exchange: "NSE", isin: "INE009A01021", sector: "IT services", profile: "general", verifiedOn: on, source: NSE },
  { symbol: "HDFCBANK", name: "HDFC Bank", exchange: "NSE", isin: "INE040A01034", sector: "Private bank", profile: "bank", verifiedOn: on, source: NSE },
  { symbol: "ICICIBANK", name: "ICICI Bank", exchange: "NSE", isin: "INE090A01021", sector: "Private bank", profile: "bank", verifiedOn: on, source: AMFI },
  { symbol: "TMPV", name: "Tata Motors Passenger Vehicles", exchange: "NSE", isin: null, sector: "Automobiles", profile: "general", verifiedOn: on, source: PUBLIC, aliases: ["TATAMOTORS", "Tata Motors"] },
  { symbol: "TMCV", name: "Tata Motors (commercial vehicles)", exchange: "NSE", isin: "INE1TAE01010", sector: "Automobiles", profile: "general", verifiedOn: on, source: NSE, aliases: ["TATAMOTORS", "TML Commercial Vehicles"] },
  { symbol: "ITC", name: "ITC", exchange: "NSE", isin: null, sector: "Consumer goods", profile: "general", verifiedOn: on, source: PUBLIC },
  { symbol: "LT", name: "Larsen & Toubro", exchange: "NSE", isin: "INE018A01030", sector: "Engineering and construction", profile: "general", verifiedOn: on, source: AMFI, aliases: ["L&T", "Larsen and Toubro"] },
];
export const EXAMPLE_SYMBOLS = ["RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK", "TMPV", "ITC", "LT"];
