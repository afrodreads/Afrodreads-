// Período de datas de um orçamento, escolhido no painel (ex.: São Luís, 1 a 5/02).
// O link do cliente só oferece os dias desse período; sem período, vale qualquer dia com vaga.

export type DayRange = { from: string | null; to: string | null }; // "AAAA-MM-DD"

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** O dia ("AAAA-MM-DD") está dentro do período? Pontas vazias não limitam. */
export function dayInRange(dayKey: string, range: DayRange | null | undefined): boolean {
  if (!range) return true;
  if (range.from && dayKey < range.from) return false;
  if (range.to && dayKey > range.to) return false;
  return true;
}

/** Data do banco (@db.Date, meia-noite UTC) → "AAAA-MM-DD". */
export function dateKeyOf(date: Date | null | undefined): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

/** "1 a 5 de fevereiro", "28 de fevereiro a 3 de março", "5 de fevereiro". */
export function formatDayRange(from: string, to: string): string {
  const [, m1, d1] = from.split("-").map(Number);
  const [, m2, d2] = to.split("-").map(Number);
  if (from === to) return `${d1} de ${MONTHS[m1 - 1]}`;
  if (m1 === m2) return `${d1} a ${d2} de ${MONTHS[m2 - 1]}`;
  return `${d1} de ${MONTHS[m1 - 1]} a ${d2} de ${MONTHS[m2 - 1]}`;
}
