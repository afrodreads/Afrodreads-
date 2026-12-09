// Temporadas de atendimento fora de São Paulo (ex.: São Luís em fevereiro).
//
// Os dias de uma temporada são só dela: o link de orçamento da temporada mostra
// apenas esses dias, e os links comuns (estúdio de SP) não oferecem esses dias,
// porque a equipe está viajando. A grade (10h e 15h), a capacidade e as travas
// do painel continuam as mesmas. Encaixe forçado pelo painel ignora tudo isso.

export type Season = {
  slug: string;
  city: string;
  /** Primeiro e último dia de atendimento (AAAA-MM-DD, inclusivos). */
  firstDay: string;
  lastDay: string;
  place: string;
  address: string;
};

export const SEASONS: readonly Season[] = [
  {
    slug: "sao-luis-2027-02",
    city: "São Luís",
    firstDay: "2027-02-01",
    lastDay: "2027-02-05",
    place: "Babaçu Studio - Edifício Ciel",
    address: "Rua Inácio Xavier de Carvalho, 660, São Francisco, São Luís - MA",
  },
];

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function seasonBySlug(slug: string | null | undefined): Season | null {
  if (!slug) return null;
  return SEASONS.find((season) => season.slug === slug) ?? null;
}

/** Temporada dona do dia ("AAAA-MM-DD"), se houver. */
export function seasonOfDay(dayKey: string): Season | null {
  return SEASONS.find((season) => dayKey >= season.firstDay && dayKey <= season.lastDay) ?? null;
}

/**
 * O dia pode ser oferecido neste link? Com temporada: só os dias dela.
 * Sem temporada (estúdio de SP): qualquer dia que não seja de uma temporada.
 */
export function dayAllowed(dayKey: string, seasonSlug: string | null | undefined): boolean {
  const owner = seasonOfDay(dayKey);
  if (seasonSlug) return owner?.slug === seasonSlug;
  return owner === null;
}

/** Temporadas que ainda têm dias pela frente (para o painel oferecer). */
export function upcomingSeasons(todayKey: string): Season[] {
  return SEASONS.filter((season) => season.lastDay >= todayKey);
}

/** "1 a 5 de fevereiro" (ou "28 de fevereiro a 3 de março"). */
export function seasonDateRange(season: Season): string {
  const [, m1, d1] = season.firstDay.split("-").map(Number);
  const [, m2, d2] = season.lastDay.split("-").map(Number);
  if (m1 === m2) return `${d1} a ${d2} de ${MONTHS[m2 - 1]}`;
  return `${d1} de ${MONTHS[m1 - 1]} a ${d2} de ${MONTHS[m2 - 1]}`;
}

/** Mês ("AAAA-MM") em que o calendário do link da temporada abre. */
export function seasonFirstMonth(season: Season): string {
  return season.firstDay.slice(0, 7);
}
