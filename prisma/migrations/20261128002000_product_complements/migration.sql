ALTER TABLE "Product"
ADD COLUMN "relatedMode" TEXT NOT NULL DEFAULT 'AUTO',
ADD COLUMN "relatedProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "Product" ADD CONSTRAINT "Product_relatedMode_check"
CHECK ("relatedMode" IN ('AUTO', 'MANUAL', 'HIDDEN'));
ALTER TABLE "Product" ADD CONSTRAINT "Product_relatedProductIds_count_check"
CHECK (cardinality("relatedProductIds") <= 4);
