-- CreateEnum
CREATE TYPE "BuddyStatus" AS ENUM ('ACTIVE', 'ENDED');

-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ChallengeKind" AS ENUM ('CHECK_INS', 'LIFT');

-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('PENDING', 'ACTIVE', 'DECLINED', 'CANCELLED', 'DONE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'BUDDY_INVITE';
ALTER TYPE "NotificationType" ADD VALUE 'BUDDY_UPDATE';
ALTER TYPE "NotificationType" ADD VALUE 'BUDDY_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE 'CHALLENGE_INVITE';
ALTER TYPE "NotificationType" ADD VALUE 'CHALLENGE_UPDATE';

-- AlterTable
ALTER TABLE "notification_settings" ADD COLUMN     "emailStreaks" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "streak_pauses" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "streak_pauses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "buddy_streaks" (
    "id" UUID NOT NULL,
    "userAId" UUID NOT NULL,
    "userBId" UUID NOT NULL,
    "status" "BuddyStatus" NOT NULL DEFAULT 'ACTIVE',
    "current" INTEGER NOT NULL DEFAULT 0,
    "longest" INTEGER NOT NULL DEFAULT 0,
    "startDate" DATE,
    "lastDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "buddy_streaks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "buddy_invites" (
    "id" UUID NOT NULL,
    "fromId" UUID NOT NULL,
    "toId" UUID,
    "code" TEXT,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "buddy_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenges" (
    "id" UUID NOT NULL,
    "creatorId" UUID NOT NULL,
    "opponentId" UUID NOT NULL,
    "kind" "ChallengeKind" NOT NULL,
    "exercise" TEXT,
    "days" INTEGER NOT NULL,
    "status" "ChallengeStatus" NOT NULL DEFAULT 'PENDING',
    "startDate" DATE,
    "endDate" DATE,
    "creatorScore" DECIMAL(10,2),
    "opponentScore" DECIMAL(10,2),
    "winnerId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "streak_pauses_userId_endDate_idx" ON "streak_pauses"("userId", "endDate");

-- CreateIndex
CREATE INDEX "buddy_streaks_userBId_idx" ON "buddy_streaks"("userBId");

-- CreateIndex
CREATE UNIQUE INDEX "buddy_streaks_userAId_userBId_key" ON "buddy_streaks"("userAId", "userBId");

-- CreateIndex
CREATE UNIQUE INDEX "buddy_invites_code_key" ON "buddy_invites"("code");

-- CreateIndex
CREATE INDEX "buddy_invites_toId_status_idx" ON "buddy_invites"("toId", "status");

-- CreateIndex
CREATE INDEX "buddy_invites_fromId_status_idx" ON "buddy_invites"("fromId", "status");

-- CreateIndex
CREATE INDEX "challenges_creatorId_status_idx" ON "challenges"("creatorId", "status");

-- CreateIndex
CREATE INDEX "challenges_opponentId_status_idx" ON "challenges"("opponentId", "status");

-- CreateIndex
CREATE INDEX "challenges_status_endDate_idx" ON "challenges"("status", "endDate");

-- AddForeignKey
ALTER TABLE "streak_pauses" ADD CONSTRAINT "streak_pauses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buddy_streaks" ADD CONSTRAINT "buddy_streaks_userAId_fkey" FOREIGN KEY ("userAId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buddy_streaks" ADD CONSTRAINT "buddy_streaks_userBId_fkey" FOREIGN KEY ("userBId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buddy_invites" ADD CONSTRAINT "buddy_invites_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buddy_invites" ADD CONSTRAINT "buddy_invites_toId_fkey" FOREIGN KEY ("toId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_opponentId_fkey" FOREIGN KEY ("opponentId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Streak badges: two new ones (3 and 500 days) and a name for each.
INSERT INTO "badges" ("code", "name", "description", "streakThreshold") VALUES
  ('STREAK_3', 'Warm Up', 'Checked in 3 days in a row', 3),
  ('STREAK_7', 'First Week', 'Checked in 7 days in a row', 7),
  ('STREAK_14', 'Two Weeks', 'Checked in 14 days in a row', 14),
  ('STREAK_30', 'One Month', 'Checked in 30 days in a row', 30),
  ('STREAK_60', 'Iron Habit', 'Checked in 60 days in a row', 60),
  ('STREAK_100', 'Century', 'Checked in 100 days in a row', 100),
  ('STREAK_200', 'Unstoppable', 'Checked in 200 days in a row', 200),
  ('STREAK_365', 'One Year', 'Checked in 365 days in a row', 365),
  ('STREAK_500', 'Legend', 'Checked in 500 days in a row', 500)
ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name", "description" = EXCLUDED."description", "streakThreshold" = EXCLUDED."streakThreshold";

-- A pair keeps one row, ordered, and a 6-digit code is six digits.
ALTER TABLE "buddy_streaks" ADD CONSTRAINT "buddy_streaks_ordered" CHECK ("userAId" < "userBId");
ALTER TABLE "buddy_invites" ADD CONSTRAINT "buddy_invites_code_digits" CHECK ("code" IS NULL OR "code" ~ '^[0-9]{6}$');
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_two_people" CHECK ("creatorId" <> "opponentId");
