-- CreateEnum
CREATE TYPE "PostKind" AS ENUM ('POST', 'RECORD', 'BADGE', 'CHECK_IN');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'CHEER';

-- DropForeignKey
ALTER TABLE "posts" DROP CONSTRAINT "posts_authorId_fkey";

-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "badgeId" INTEGER,
ADD COLUMN     "checkInId" UUID,
ADD COLUMN     "kind" "PostKind" NOT NULL DEFAULT 'POST',
ADD COLUMN     "records" JSONB,
ADD COLUMN     "workoutId" UUID;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "shareAchievements" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "shareCheckIns" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "cheers" (
    "id" UUID NOT NULL,
    "fromId" UUID NOT NULL,
    "toId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cheers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cheers_toId_idx" ON "cheers"("toId");

-- CreateIndex
CREATE UNIQUE INDEX "cheers_fromId_toId_day_key" ON "cheers"("fromId", "toId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "posts_workoutId_key" ON "posts"("workoutId");

-- CreateIndex
CREATE UNIQUE INDEX "posts_checkInId_key" ON "posts"("checkInId");

-- CreateIndex
CREATE UNIQUE INDEX "posts_authorId_badgeId_key" ON "posts"("authorId", "badgeId");

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "workout_logs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_authorId_badgeId_fkey" FOREIGN KEY ("authorId", "badgeId") REFERENCES "user_badges"("userId", "badgeId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_checkInId_fkey" FOREIGN KEY ("checkInId") REFERENCES "check_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cheers" ADD CONSTRAINT "cheers_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cheers" ADD CONSTRAINT "cheers_toId_fkey" FOREIGN KEY ("toId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

