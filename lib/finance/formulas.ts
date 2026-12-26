/** Pure ratio formulas. No I/O, no rounding. `null` means the ratio is not meaningful for these inputs. */
export const growthPct = (cur: number, prev: number) => (prev <= 0 ? null : ((cur - prev) / prev) * 100);
export const marginPct = (part: number, revenue: number) => (revenue <= 0 ? null : (part / revenue) * 100);
export const totalDebt = (short: number, long: number, leases = 0) => short + long + leases;
export const debtToEquity = (debt: number, equity: number) => (equity <= 0 ? null : debt / equity);
/** Exceptional items are signed: gains positive, losses negative. */
export const ebitFromPbt = (pbt: number, financeCost: number, exceptional: number) => pbt + financeCost - exceptional;
export const interestCoverage = (ebit: number, financeCost: number) => (financeCost === 0 ? null : ebit / financeCost);
export const average = (closing: number, opening: number | null) => (opening === null ? closing : (closing + opening) / 2);
export const returnPct = (profit: number, averageBase: number) => (averageBase <= 0 ? null : (profit / averageBase) * 100);
export const capitalEmployed = (assets: number, currentLiabilities: number) => assets - currentLiabilities;
/** Filings show capex either as an outflow (negative) or a positive amount; both mean money spent. */
export const freeCashFlow = (ocf: number, capex: number) => ocf - Math.abs(capex);
export const multiple = (numerator: number, denominator: number) => (denominator <= 0 ? null : numerator / denominator);
export const enterpriseValue = (cap: number, debt: number, nci: number, cash: number) => cap + debt + nci - cash;
export const ttmFromYtd = (year: number, ytd: number, previousYtd: number) => year + ytd - previousYtd;
