"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatBRL } from "@/lib/format";
import { QUOTE_CHOICE_LABEL, type QuotePaymentChoices } from "@/lib/paymentOptions";
import { formatDayRange } from "@/lib/quoteDays";
import { saoPauloDateKey } from "@/lib/timezone";
import { MonthCalendar } from "@/components/booking/MonthCalendar";

// Sugestões de temporada: o campo é livre, dá para digitar qualquer lugar.
const SEASON_SUGGESTIONS = ["São Luís - Babaçu Studio (Edifício Ciel, Rua Inácio Xavier de Carvalho, 660, São Francisco)"];

type ServiceOption = { slug: string; name: string; basePrice: number | null };

export function NewQuoteForm() {
  const router = useRouter();
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [serviceSlug, setServiceSlug] = useState("");
  const [paymentOptions, setPaymentOptions] = useState<QuotePaymentChoices>("CLIENT_CHOICE");
  const [basePrices, setBasePrices] = useState<Record<string, number | null>>({});
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const servicePrice = priceOverrides[serviceSlug] ?? basePrices[serviceSlug] ?? 0;
  const setServicePrice = (value: number) =>
    setPriceOverrides((prev) => ({ ...prev, [serviceSlug]: value }));
  const [isOutOfTownSeason, setIsOutOfTownSeason] = useState(false);
  // Período que o link oferece: 1º clique = primeiro dia, 2º clique = último dia.
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const [seasonName, setSeasonName] = useState("");
  const [currentMonth] = useState(() => saoPauloDateKey(new Date()).slice(0, 7));
  const hasRange = !!rangeFrom && !!rangeTo;
  const season = seasonName.trim();

  function pickDay(day: string) {
    if (!rangeFrom || rangeTo || day < rangeFrom) {
      setRangeFrom(day);
      setRangeTo("");
    } else {
      setRangeTo(day);
    }
  }
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/services")
      .then((res) => res.json())
      .then((data) => {
        const list: ServiceOption[] = data.services ?? [];
        const map: Record<string, number | null> = {};
        for (const service of list) {
          map[service.slug] = service.basePrice;
        }
        setServices(list);
        setBasePrices(map);
        setServiceSlug((current) => current || list[0]?.slug || "");
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setGeneratedUrl(null);
    setCopied(false);
    try {
      const response = await fetch("/api/admin/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceSlug,
          servicePrice,
          isOutOfTownSeason: isOutOfTownSeason || !!season,
          availableFrom: hasRange ? rangeFrom : null,
          availableTo: hasRange ? rangeTo : null,
          seasonName: season || null,
          paymentOptions,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "Não foi possível gerar o orçamento.");
        return;
      }
      setGeneratedUrl(data.url);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyMessage() {
    if (!generatedUrl) return;
    const service = services.find((s) => s.slug === serviceSlug);
    const howToPay =
      paymentOptions === "DEPOSIT_ONLY"
        ? "Para garantir o horário, é só pagar o sinal pelo próprio link."
        : paymentOptions === "FULL_ONLY"
          ? "Para garantir o horário, é só pagar pelo próprio link."
          : "Para garantir o horário, você escolhe: pagar só o sinal ou já pagar o valor total.";
    const where = season ? ` na temporada ${season}` : "";
    const when = hasRange ? ` Datas disponíveis: ${formatDayRange(rangeFrom, rangeTo)}.` : "";
    const message = [
      `Oi! Aqui é da Afro Dreads 💛 Segue o seu link para agendar ${service?.name ?? "o serviço"}${where} (valor: ${formatBRL(servicePrice)}):`,
      generatedUrl,
      `${when.trim() ? `${when.trim()} ` : ""}No link você vê os dias com vaga e escolhe o melhor para você. ${howToPay} O horário fica reservado enquanto você paga, e o link vale por 48 horas.`,
    ].join("\n\n");
    navigator.clipboard.writeText(message).then(() => setCopied(true));
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 space-y-4 rounded-2xl border border-white/10 bg-brand-gray p-6"
    >
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="mb-2 block text-sm font-medium text-brand-white/80">Serviço</label>
          <select
            value={serviceSlug}
            onChange={(e) => setServiceSlug(e.target.value)}
            className="rounded-lg border border-white/20 bg-brand-black px-4 py-3 text-brand-white"
          >
            {services.map((service) => (
              <option key={service.slug} value={service.slug}>
                {service.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-brand-white/80">
            Valor combinado (R$)
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={servicePrice || ""}
            onChange={(e) => setServicePrice(Number(e.target.value))}
            className="rounded-lg border border-white/20 bg-brand-black px-4 py-3 text-brand-white"
          />
        </div>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-brand-white/80">Pagamento no link</label>
        <select
          value={paymentOptions}
          onChange={(e) => setPaymentOptions(e.target.value as QuotePaymentChoices)}
          className="rounded-lg border border-white/20 bg-brand-black px-4 py-3 text-brand-white"
        >
          {(Object.keys(QUOTE_CHOICE_LABEL) as QuotePaymentChoices[]).map((value) => (
            <option key={value} value={value}>
              {QUOTE_CHOICE_LABEL[value]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-brand-white/80">Datas disponíveis no link</p>
        <p className="mb-3 text-xs text-brand-white/50">
          Clique no primeiro e no último dia. Sem datas, o cliente vê qualquer dia com vaga.
        </p>
        {serviceSlug && (
          <div className="max-w-md">
            <MonthCalendar
              serviceSlug={serviceSlug}
              value={rangeFrom}
              rangeEnd={rangeTo || null}
              onChange={pickDay}
              initialMonth={currentMonth}
              minMonth={currentMonth}
              allowFullDays
            />
          </div>
        )}
        <div className="mt-2 flex items-center gap-3 text-sm">
          <span className="text-brand-white/80">
            {hasRange
              ? `De ${formatDayRange(rangeFrom, rangeTo)}`
              : rangeFrom
                ? `A partir de ${formatDayRange(rangeFrom, rangeFrom)}: agora clique no último dia`
                : "Todas as datas com vaga"}
          </span>
          {rangeFrom && (
            <button
              type="button"
              onClick={() => {
                setRangeFrom("");
                setRangeTo("");
              }}
              className="text-xs text-brand-white/50 underline hover:text-brand-white"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="temporada" className="mb-2 block text-sm font-medium text-brand-white/80">
          Temporada (opcional)
        </label>
        <input
          id="temporada"
          list="temporadas"
          value={seasonName}
          onChange={(e) => setSeasonName(e.target.value)}
          maxLength={200}
          placeholder="Ex.: São Luís - Babaçu Studio"
          className="w-full rounded-lg border border-white/20 bg-brand-black px-4 py-3 text-brand-white placeholder:text-brand-white/30"
        />
        <datalist id="temporadas">
          {SEASON_SUGGESTIONS.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
        {season && <p className="mt-1 text-xs text-brand-white/50">Temporada fora de SP: sinal de 50%.</p>}
      </div>

      <label className="flex items-center gap-3 text-sm text-brand-white/80">
        <input
          type="checkbox"
          checked={isOutOfTownSeason || !!season}
          disabled={!!season}
          onChange={(e) => setIsOutOfTownSeason(e.target.checked)}
          className="h-4 w-4 accent-brand-yellow"
        />
        Atendimento por temporada, fora de São Paulo
      </label>

      <button
        type="submit"
        disabled={submitting || !servicePrice || !serviceSlug || (!!rangeFrom && !rangeTo)}
        className="rounded-full bg-brand-yellow px-6 py-2 text-sm font-bold text-brand-black disabled:opacity-50"
      >
        {submitting ? "Gerando..." : "Gerar link"}
      </button>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {generatedUrl && (
        <div className="rounded-lg bg-brand-black/60 p-4 text-sm">
          <p className="break-all text-brand-yellow">{generatedUrl}</p>
          <button
            type="button"
            onClick={handleCopyMessage}
            className="mt-3 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-brand-white/80 hover:border-brand-yellow"
          >
            {copied ? "Mensagem copiada!" : "Copiar mensagem para WhatsApp"}
          </button>
        </div>
      )}
    </form>
  );
}
