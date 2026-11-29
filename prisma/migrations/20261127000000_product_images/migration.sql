ALTER TABLE "Product" ADD COLUMN "instagramUrl" TEXT;

CREATE TABLE "ProductImage" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "publicId" TEXT NOT NULL UNIQUE,
  "url" TEXT NOT NULL,
  "width" INTEGER NOT NULL CHECK ("width" > 0),
  "height" INTEGER NOT NULL CHECK ("height" > 0),
  "alt" TEXT NOT NULL,
  "variantId" TEXT,
  "published" BOOLEAN NOT NULL DEFAULT false,
  "position" INTEGER NOT NULL DEFAULT 0 CHECK ("position" >= 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ProductImage_productId_published_position_idx" ON "ProductImage"("productId", "published", "position");
