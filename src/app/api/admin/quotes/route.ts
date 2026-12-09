import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { nanoid } from "nanoid";
import { prisma } from "@/lib/prisma";
import { parseDateKey } from "@/lib/timezone";

const QUOTE_EXPIRATION_HOURS = 48;

const createQuoteSchema = z.object({
  serviceSlug: z.string(),
  servicePrice: z.number().positive(),
  isOutOfTownSeason: z.boolean().default(false),
  // Período que o link oferece ("AAAA-MM-DD"), escolhido no calendário do painel.
  availableFrom: z.string().nullish(),
  availableTo: z.string().nullish(),
  // Temporada fora de SP digitada no painel (ex.: "São Luís - Babaçu Studio").
  seasonName: z.string().trim().max(200).nullish(),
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

  const availableFrom = data.availableFrom ? parseDateKey(data.availableFrom) : null;
  const availableTo = data.availableTo ? parseDateKey(data.availableTo) : null;
  if ((data.availableFrom && !availableFrom) || (data.availableTo && !availableTo)) {
    return NextResponse.json({ error: "Data inválida" }, { status: 400 });
  }
  if (availableFrom && availableTo && availableTo < availableFrom) {
    return NextResponse.json({ error: "A data final vem antes da inicial." }, { status: 400 });
  }
  const seasonName = data.seasonName || null;

  const token = nanoid(24);
  const expiresAt = new Date(Date.now() + QUOTE_EXPIRATION_HOURS * 60 * 60 * 1000);

  const quote = await prisma.quote.create({
    data: {
      token,
      serviceId: service.id,
      servicePrice: data.servicePrice,
      // Temporada fora de SP sempre usa o sinal de 50%.
      isOutOfTownSeason: data.isOutOfTownSeason || seasonName !== null,
      availableFrom,
      availableTo,
      seasonName,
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
