-- Orçamento de temporada fora de SP com dias próprios (ex.: São Luís, 1 a 5/02/2027).
ALTER TABLE "Quote" ADD COLUMN "seasonSlug" TEXT;
