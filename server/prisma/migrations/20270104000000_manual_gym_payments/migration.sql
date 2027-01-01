-- Payments for the CALFIT subscription that an admin records by hand (UPI or bank transfer), before online billing.
-- AlterTable
ALTER TABLE "gym_invoices" ADD COLUMN     "method" "PaymentMethod",
ADD COLUMN     "note" TEXT,
ADD COLUMN     "recordedById" UUID,
ADD COLUMN     "reference" TEXT;
