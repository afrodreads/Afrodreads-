import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { nanoid } from "nanoid";
import { prisma } from "@/lib/prisma";
import { seasonBySlug } from "@/lib/seasons";

const QUOTE_EXPIRATION_HOURS = 48;

const createQuoteSchema = z.object({
  serviceSlug: z.string(),
  servicePrice: z.number().positive(),
  isOutOfTownSeason: z.boolean().default(false),
  // Temporada com dias próprios (ex.: "sao-luis-2027-02"). O link só mostra os dias dela.
  seasonSlug: z.string().max(60).nullish(),
  // O que o cliente pode pagar no checkout: escolher, só sinal ou só o valor total.
  paymentOptions: z.enum(["CLIENT_CHOICE", "DEPOSIT_ONLY", "FULL_ONLY"]).default("CLIENT_CHOICE"),
});

export async function POST(request: NextRequest) {
  const parsed = createQuoteSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const service = await prisma.service.findUnique({ where: { slug: data.serviceSlug } });
  if (!service || !service.active) {
    return NextResponse.json({ error: "Serviço não encontrado" }, { status: 404 });
  }

  const season = data.seasonSlug ? seasonBySlug(data.seasonSlug) : null;
  if (data.seasonSlug && !season) {
    return NextResponse.json({ error: "Temporada não encontrada" }, { status: 400 });
  }

  const token = nanoid(24);
  const expiresAt = new Date(Date.now() + QUOTE_EXPIRATION_HOURS * 60 * 60 * 1000);

  const quote = await prisma.quote.create({
    data: {
      token,
      serviceId: service.id,
      servicePrice: data.servicePrice,
      // Temporada fora de SP sempre usa o sinal de 50%.
      isOutOfTownSeason: data.isOutOfTownSeason || season !== null,
      seasonSlug: season?.slug ?? null,
      paymentOptions: data.paymentOptions,
      expiresAt,
    },
  });

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  return NextResponse.json(
    { quote, url: `${siteUrl}/orcamento/${token}` },
    { status: 201 },
  );
}
