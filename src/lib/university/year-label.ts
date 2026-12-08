const ORD = ["1st", "2nd", "3rd", "4th", "5th"];

/** The plain name students use for a year of the DPT: "DPT 1st Year". */
export function dptYear(n: number): string {
  return `DPT ${ORD[n - 1] ?? `${n}th`} Year`;
}
