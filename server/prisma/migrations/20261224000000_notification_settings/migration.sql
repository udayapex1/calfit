-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'FRIEND_POST';
ALTER TYPE "NotificationType" ADD VALUE 'PAYMENT_RECEIVED';

-- AlterTable
ALTER TABLE "device_tokens" ADD COLUMN     "channels" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "notification_settings" (
    "userId" UUID NOT NULL,
    "pushFriends" BOOLEAN NOT NULL DEFAULT true,
    "pushGym" BOOLEAN NOT NULL DEFAULT true,
    "pushFees" BOOLEAN NOT NULL DEFAULT true,
    "pushReminders" BOOLEAN NOT NULL DEFAULT true,
    "emailFees" BOOLEAN NOT NULL DEFAULT true,
    "emailGym" BOOLEAN NOT NULL DEFAULT true,
    "emailFriends" BOOLEAN NOT NULL DEFAULT true,
    "followerEmailAt" TIMESTAMP(3),

    CONSTRAINT "notification_settings_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "notification_settings" ADD CONSTRAINT "notification_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

