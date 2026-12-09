-- Orçamento com período de datas e temporada escolhidos no painel (ex.: São Luís, 1 a 5/02).
-- Só colunas opcionais: orçamentos antigos continuam iguais.
ALTER TABLE "Quote" ADD COLUMN "availableFrom" DATE,
ADD COLUMN "availableTo" DATE,
ADD COLUMN "seasonName" TEXT;
