CREATE TABLE "OperationHealth" (
  id TEXT PRIMARY KEY,
  "lastAttemptAt" TIMESTAMP(3) NOT NULL,
  "lastSuccessAt" TIMESTAMP(3),
  "errorCode" TEXT
);
CREATE INDEX "CheckoutThrottle_windowStart_idx" ON "CheckoutThrottle" ("windowStart");
