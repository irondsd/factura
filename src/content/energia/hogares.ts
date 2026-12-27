/** How many homes using `kwhMes` a month would use as much electricity in a
 * year as the plant generated. An equivalence, not a supply: everything goes
 * into one grid. */
export const hogaresEquivalentes = (mwh12: number, kwhMes: number): number =>
  kwhMes > 0 ? (mwh12 * 1000) / (kwhMes * 12) : 0;
