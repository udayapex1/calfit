-- CreateEnum
CREATE TYPE "PaymentOrderStatus" AS ENUM ('PENDING', 'PAID', 'EXPIRED', 'FAILED');

-- CreateTable
CREATE TABLE "gym_payment_orders" (
    "id" UUID NOT NULL,
    "orderId" TEXT NOT NULL,
    "gymId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "months" INTEGER NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "status" "PaymentOrderStatus" NOT NULL DEFAULT 'PENDING',
    "cfOrderId" TEXT,
    "cfPaymentId" TEXT,
    "paymentGroup" TEXT,
    "failureReason" TEXT,
    "invoiceId" UUID,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gym_payment_orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "gym_payment_orders_orderId_key" ON "gym_payment_orders"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "gym_payment_orders_invoiceId_key" ON "gym_payment_orders"("invoiceId");

-- CreateIndex
CREATE INDEX "gym_payment_orders_gymId_createdAt_idx" ON "gym_payment_orders"("gymId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "gym_payment_orders" ADD CONSTRAINT "gym_payment_orders_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "gyms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

