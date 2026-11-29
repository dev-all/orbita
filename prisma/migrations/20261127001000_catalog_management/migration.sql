ALTER TABLE "Variant" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
CREATE UNIQUE INDEX "Variant_sku_case_insensitive_key" ON "Variant" (lower("sku"));

ALTER TABLE "Product" DROP CONSTRAINT "Product_package_positive";
ALTER TABLE "Product" ADD CONSTRAINT "Product_package_valid" CHECK (
  "weightGrams" >= 0 AND "widthCm" >= 0 AND "heightCm" >= 0 AND "depthCm" >= 0
  AND (NOT "active" OR ("weightGrams" > 0 AND "widthCm" > 0 AND "heightCm" > 0 AND "depthCm" > 0))
);
