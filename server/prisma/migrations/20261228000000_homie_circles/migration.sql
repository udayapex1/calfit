-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'CIRCLE_INVITE';
ALTER TYPE "NotificationType" ADD VALUE 'CIRCLE_UPDATE';
ALTER TYPE "NotificationType" ADD VALUE 'CIRCLE_POKE';

-- CreateTable
CREATE TABLE "circle_members" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "joinedAt" TIMESTAMP(3),

    CONSTRAINT "circle_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homie_streaks" (
    "ownerId" UUID NOT NULL,
    "current" INTEGER NOT NULL DEFAULT 0,
    "longest" INTEGER NOT NULL DEFAULT 0,
    "lastDate" DATE,
    "holdDate" DATE,

    CONSTRAINT "homie_streaks_pkey" PRIMARY KEY ("ownerId")
);

-- CreateTable
CREATE TABLE "circle_pokes" (
    "fromId" UUID NOT NULL,
    "toId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "circle_pokes_pkey" PRIMARY KEY ("fromId","toId","day")
);

-- CreateIndex
CREATE INDEX "circle_members_memberId_status_idx" ON "circle_members"("memberId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "circle_members_ownerId_memberId_key" ON "circle_members"("ownerId", "memberId");

-- CreateIndex
CREATE INDEX "circle_pokes_toId_day_idx" ON "circle_pokes"("toId", "day");

-- AddForeignKey
ALTER TABLE "circle_members" ADD CONSTRAINT "circle_members_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "circle_members" ADD CONSTRAINT "circle_members_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homie_streaks" ADD CONSTRAINT "homie_streaks_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

