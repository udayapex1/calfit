-- CreateEnum
CREATE TYPE "ChallengeScope" AS ENUM ('GYM', 'FRIENDS');

-- AlterEnum
ALTER TYPE "ReportTarget" ADD VALUE 'MESSAGE';

-- AlterEnum
ALTER TYPE "ChatKind" ADD VALUE 'GYM';

-- AlterTable
ALTER TABLE "gyms" ADD COLUMN     "memberChat" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "likes" ADD COLUMN     "level" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "chats" ADD COLUMN     "gymId" UUID;

-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "hiddenAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "group_challenges" (
    "id" UUID NOT NULL,
    "creatorId" UUID NOT NULL,
    "scope" "ChallengeScope" NOT NULL,
    "gymId" UUID,
    "kind" "ChallengeKind" NOT NULL,
    "goal" INTEGER,
    "exercise" TEXT,
    "days" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "group_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group_challenge_members" (
    "challengeId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "group_challenge_members_pkey" PRIMARY KEY ("challengeId","userId")
);

-- CreateIndex
CREATE INDEX "group_challenges_gymId_endDate_idx" ON "group_challenges"("gymId", "endDate");

-- CreateIndex
CREATE INDEX "group_challenges_creatorId_idx" ON "group_challenges"("creatorId");

-- CreateIndex
CREATE INDEX "group_challenge_members_userId_idx" ON "group_challenge_members"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "chats_gymId_key" ON "chats"("gymId");

-- AddForeignKey
ALTER TABLE "group_challenges" ADD CONSTRAINT "group_challenges_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_challenge_members" ADD CONSTRAINT "group_challenge_members_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "group_challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;
