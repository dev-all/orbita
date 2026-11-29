ALTER TYPE "OrderStatus" ADD VALUE 'EXPIRED';
CREATE TYPE "ReservationStatus" AS ENUM ('NONE', 'ACTIVE', 'COMMITTED', 'RELEASED');
ALTER TABLE "Customer" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "Customer" ADD COLUMN "phone" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "variantLabel" TEXT;
ALTER TABLE "Order"
  ADD COLUMN "reservationStatus" "ReservationStatus" NOT NULL DEFAULT 'NONE',
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0 CHECK ("version" >= 0),
  ADD COLUMN "requestKey" TEXT UNIQUE,
  ADD COLUMN "requestHash" TEXT,
  ADD COLUMN "createdBy" TEXT,
  ADD COLUMN "customerName" TEXT,
  ADD COLUMN "customerPhone" TEXT,
  ADD COLUMN "customerEmail" TEXT,
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "carrier" TEXT,
  ADD COLUMN "trackingCode" TEXT,
  ADD COLUMN "shippedAt" TIMESTAMP(3),
  ADD COLUMN "deliveredAt" TIMESTAMP(3),
  ADD COLUMN "refundPending" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "refundReference" TEXT UNIQUE;
CREATE INDEX "Order_status_reservationStatus_reservationExpiresAt_idx" ON "Order"("status", "reservationStatus", "reservationExpiresAt");
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");
CREATE TABLE "OrderEvent" (
  "id" TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "action" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "fromStatus" "OrderStatus",
  "toStatus" "OrderStatus" NOT NULL,
  "note" TEXT NOT NULL,
  "requestKey" TEXT UNIQUE,
  "requestHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "OrderEvent_orderId_createdAt_idx" ON "OrderEvent"("orderId", "createdAt");
