"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { calculateDeposit } from "@/lib/pricing";
import { formatBRL, formatDateTimeBR, formatTimeBR } from "@/lib/format";
import { saoPauloDateKey } from "@/lib/timezone";
import { seasonDateRange, seasonFirstMonth, type Season } from "@/lib/seasons";
import { MonthCalendar } from "./MonthCalendar";

type ServiceOption = { slug: string; name: string; minHours: number; maxHours: number; basePrice: number | null };

export type QuoteInfo = {
  token: string;
  serviceSlug: string;
  serviceName: string;
  servicePrice: number;
  isOutOfTownSeason: boolean;
  /** Temporada com dias próprios (ex.: São Luís): o calendário só mostra os dias dela. */
  season?: Season | null;
};

// Quando vem de um orçamento (link gerado pelo admin), serviço e valor já
// estão travados: o assistente pula direto para a etapa de data/horário.
const FULL_STEPS = ["Serviço", "Data e horário", "Seus dados", "Resumo"] as const;
const QUOTE_STEPS = [
  { label: "Data e horário", stepIndex: 1 },
  { label: "Seus dados", stepIndex: 2 },
  { label: "Resumo", stepIndex: 3 },
];

export function BookingFlow({ quote }: { quote?: QuoteInfo }) {
  const router = useRouter();
  const [step, setStep] = useState(quote ? 1 : 0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [services, setServices] = useState<ServiceOption[]>([]);
  const [serviceSlug, setServiceSlug] = useState(quote?.serviceSlug ?? "");
  // Mês atual de São Paulo: primeiro mês do calendário.
  const [currentMonth] = useState(() => saoPauloDateKey(new Date()).slice(0, 7));
  const season = quote?.season ?? null;
  // Link de temporada abre direto no mês dela (ex.: fevereiro para São Luís).
  const calendarStart = season && seasonFirstMonth(season) > currentMonth ? seasonFirstMonth(season) : currentMonth;
  const [isOutOfTownSeason, setIsOutOfTownSeason] = useState(quote?.isOutOfTownSeason ?? false);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const [basePrices, setBasePrices] = useState<Record<string, number | null>>({});
  // Valor derivado: orçamento (travado) > valor digitado > preço base do serviço.
  const servicePrice =
    quote?.servicePrice ?? priceOverrides[serviceSlug] ?? basePrices[serviceSlug] ?? 0;
  const setServicePrice = (value: number) =>
    setPriceOverrides((prev) => ({ ...prev, [serviceSlug]: value }));

  const [date, setDate] = useState("");
  const [slotsState, setSlotsState] = useState<{ key: string; slots: string[] } | null>(null);
  const [chosenSlot, setChosenSlot] = useState<string | null>(null);
  // Horários só valem para o par serviço+data em que foram carregados.
  const slotsKey = `${serviceSlug}|${date}`;
  const loadingSlots = !!date && slotsState?.key !== slotsKey;
  const availableSlots = slotsState?.key === slotsKey ? slotsState.slots : [];
  const selectedSlot = chosenSlot && availableSlots.includes(chosenSlot) ? chosenSlot : null;
  const setSelectedSlot = setChosenSlot;

  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [notes, setNotes] = useState("");

  const selectedServiceName = quote?.serviceName ?? services.find((s) => s.slug === serviceSlug)?.name ?? "";

  const depositPreview = useMemo(() => {
    if (!servicePrice || !selectedSlot) return null;
    return calculateDeposit({
      servicePrice,
      scheduledStart: new Date(selectedSlot),
      isOutOfTownSeason,
    });
  }, [servicePrice, selectedSlot, isOutOfTownSeason]);

  useEffect(() => {
    if (quote) return; // serviço e valor já travados pelo orçamento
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
  }, [quote]);

  useEffect(() => {
    if (!date) return;
    const key = `${serviceSlug}|${date}`;
    let cancelled = false;
    const seasonParam = season ? `&season=${encodeURIComponent(season.slug)}` : "";
    fetch(`/api/availability?service=${serviceSlug}&date=${date}${seasonParam}`)
      .then((res) => res.json())
      .then((data) => data.slots ?? [])
      .catch(() => [])
      .then((slots: string[]) => {
        if (!cancelled) setSlotsState({ key, slots });
      });
    return () => {
      cancelled = true;
    };
  }, [date, serviceSlug, season]);

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      const endpoint = quote ? `/api/quotes/${quote.token}/complete` : "/api/bookings";
      const body = quote
        ? { scheduledStart: selectedSlot, clientName, clientEmail, clientPhone, notes }
        : {
            serviceSlug,
            scheduledStart: selectedSlot,
            servicePrice,
            isOutOfTownSeason,
            clientName,
            clientEmail,
            clientPhone,
            notes,
          };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error?.formErrors?.[0] ?? data.error ?? "Não foi possível agendar.");
        return;
      }
      router.push(`/checkout/${data.booking.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-32">
      <h1 className="font-display text-3xl uppercase text-brand-white sm:text-5xl">
        Agende seu horário
      </h1>

      {quote && (
        <div className="mt-6 rounded-2xl border border-brand-yellow/40 bg-brand-yellow/10 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-brand-yellow">
            Orçamento da Afro Dreads
          </p>
          <p className="mt-1 text-lg font-semibold text-brand-white">{quote.serviceName}</p>
          <p className="text-sm text-brand-white/70">
            {formatBRL(quote.servicePrice)}
            {quote.season
              ? ` · Atendimento em ${quote.season.city}`
              : quote.isOutOfTownSeason && " · Atendimento fora de São Paulo"}
          </p>
          {quote.season && (
            <div className="mt-3 border-t border-brand-yellow/20 pt-3 text-sm text-brand-white/80">
              <p>
                <span className="font-semibold text-brand-yellow">{quote.season.city}</span> · de{" "}
                {seasonDateRange(quote.season)}
              </p>
              <p className="mt-1 font-semibold text-brand-white">{quote.season.place}</p>
              <p className="text-brand-white/60">{quote.season.address}</p>
            </div>
          )}
        </div>
      )}

      <ol className="mt-8 flex gap-4 text-xs font-semibold uppercase tracking-wide text-brand-white/40">
        {quote
          ? QUOTE_STEPS.map((s, index) => (
              <li key={s.label} className={s.stepIndex <= step ? "text-brand-yellow" : ""}>
                {index + 1}. {s.label}
              </li>
            ))
          : FULL_STEPS.map((label, index) => (
              <li key={label} className={index <= step ? "text-brand-yellow" : ""}>
                {index + 1}. {label}
              </li>
            ))}
      </ol>

      <div className="mt-10 rounded-2xl border border-white/10 bg-brand-gray p-6">
        {step === 0 && (
          <div className="space-y-6">
            <div>
              <label className="mb-2 block text-sm font-medium text-brand-white/80">
                Serviço
              </label>
              <select
                value={serviceSlug}
                onChange={(e) => setServiceSlug(e.target.value)}
                className="w-full rounded-lg border border-white/20 bg-brand-black px-4 py-3 text-brand-white"
              >
                {services.map((service) => (
                  <option key={service.slug} value={service.slug}>
                    {service.name} ({service.minHours}h–{service.maxHours}h)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-brand-white/80">
                Valor do serviço (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={servicePrice || ""}
                onChange={(e) => setServicePrice(Number(e.target.value))}
                placeholder="Valor combinado previamente com a Afro Dreads"
                className="w-full rounded-lg border border-white/20 bg-brand-black px-4 py-3 text-brand-white placeholder:text-brand-white/30"
              />
              <p className="mt-1 text-xs text-brand-white/40">
                Valor de referência do estúdio — ajuste se combinou um valor diferente.
              </p>
            </div>

            <label className="flex items-center gap-3 text-sm text-brand-white/80">
              <input
                type="checkbox"
                checked={isOutOfTownSeason}
                onChange={(e) => setIsOutOfTownSeason(e.target.checked)}
                className="h-4 w-4 accent-brand-yellow"
              />
              Atendimento por temporada, fora de São Paulo
            </label>

            <StepActions
              onNext={() => setStep(1)}
              nextDisabled={!servicePrice}
            />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <p className="mb-2 block text-sm font-medium text-brand-white/80">Escolha o dia</p>
              {serviceSlug && (
                <MonthCalendar
                  serviceSlug={serviceSlug}
                  value={date}
                  onChange={setDate}
                  initialMonth={calendarStart}
                  minMonth={calendarStart}
                  season={season?.slug}
                />
              )}
            </div>

            {date && (
              <div>
                <p className="mb-2 block text-sm font-medium text-brand-white/80">Período disponível</p>
                {loadingSlots && <p className="text-sm text-brand-white/50">Carregando horários...</p>}
                {!loadingSlots && availableSlots.length === 0 && (
                  <p className="text-sm text-brand-white/50">Esta data acabou de lotar. Escolha outro dia.</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {availableSlots.map((slot) => (
                    <button
                      key={slot}
                      onClick={() => setSelectedSlot(slot)}
                      className={`rounded-full border px-4 py-2 text-sm ${
                        selectedSlot === slot
                          ? "border-brand-yellow bg-brand-yellow text-brand-black"
                          : "border-white/20 text-brand-white/80 hover:border-brand-yellow"
                      }`}
                    >
                      {Number(formatTimeBR(new Date(slot)).slice(0, 2)) < 13 ? "Manhã" : "Tarde"} · {formatTimeBR(new Date(slot))}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <StepActions
              onBack={quote ? undefined : () => setStep(0)}
              onNext={() => setStep(2)}
              nextDisabled={!selectedSlot}
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <Input label="Nome completo" value={clientName} onChange={setClientName} />
            <Input label="E-mail" type="email" value={clientEmail} onChange={setClientEmail} />
            <Input label="Telefone / WhatsApp" value={clientPhone} onChange={setClientPhone} />
            <div>
              <label className="mb-2 block text-sm font-medium text-brand-white/80">
                Observações (opcional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full rounded-lg border border-white/20 bg-brand-black px-4 py-3 text-brand-white"
              />
            </div>

            <StepActions
              onBack={() => setStep(1)}
              onNext={() => setStep(3)}
              nextDisabled={!clientName || !clientEmail || !clientPhone}
            />
          </div>
        )}

        {step === 3 && depositPreview && (
          <div className="space-y-6">
            <SummaryRow label="Serviço" value={selectedServiceName} />
            <SummaryRow label="Data e horário" value={formatDateTimeBR(new Date(selectedSlot!))} />
            <SummaryRow label="Valor do serviço" value={formatBRL(servicePrice)} />
            <SummaryRow
              label="Sinal para reservar"
              value={`${formatBRL(depositPreview.depositAmount)}${
                depositPreview.depositIsPercentage ? " (50%)" : ""
              }`}
              highlight
            />
            <SummaryRow label="Restante no dia" value={formatBRL(depositPreview.remainingAmount)} />

            <p className="rounded-lg bg-brand-yellow/10 p-4 text-xs text-brand-white/80">
              No próximo passo você escolhe: pagar só o sinal ou já pagar o valor total. Seu horário fica
              reservado enquanto você paga.
            </p>

            <p className="rounded-lg bg-brand-black/60 p-4 text-xs text-brand-white/60">
              Cancelamentos com 2 dias ou mais de antecedência têm o valor pago devolvido.
              Com 1 dia ou no mesmo dia do atendimento, o sinal não é reembolsado.
            </p>

            {error && <p className="text-sm text-red-400">{error}</p>}

            <StepActions
              onBack={() => setStep(2)}
              onNext={handleSubmit}
              nextLabel={submitting ? "Reservando..." : "Reservar e pagar"}
              nextDisabled={submitting}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function StepActions({
  onBack,
  onNext,
  nextDisabled,
  nextLabel = "Continuar",
}: {
  onBack?: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  nextLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 pt-2">
      {onBack ? (
        <button onClick={onBack} className="text-sm font-medium text-brand-white/60 hover:text-brand-white">
          Voltar
        </button>
      ) : (
        <span />
      )}
      <button
        onClick={onNext}
        disabled={nextDisabled}
        className="whitespace-nowrap rounded-full bg-brand-yellow px-6 py-2 text-sm font-bold text-brand-black transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
      >
        {nextLabel}
      </button>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-brand-white/80">{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-white/20 bg-brand-black px-4 py-3 text-brand-white"
      />
    </div>
  );
}

function SummaryRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
      <span className="shrink-0 text-sm text-brand-white/60">{label}</span>
      <span className={`text-right text-sm font-semibold ${highlight ? "text-brand-yellow" : "text-brand-white"}`}>
        {value}
      </span>
    </div>
  );
}
