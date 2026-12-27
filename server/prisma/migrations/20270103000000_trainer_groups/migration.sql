-- Trainers invited by email, and named groups of members with one trainer each.
-- AlterTable
ALTER TABLE "gym_members" ADD COLUMN     "invitedEmail" TEXT;

-- CreateTable
CREATE TABLE "trainer_groups" (
    "id" UUID NOT NULL,
    "gymId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "trainerId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trainer_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainer_group_members" (
    "groupId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trainer_group_members_pkey" PRIMARY KEY ("groupId","memberId")
);

-- CreateIndex
CREATE INDEX "trainer_groups_trainerId_idx" ON "trainer_groups"("trainerId");

-- CreateIndex
CREATE UNIQUE INDEX "trainer_groups_gymId_name_key" ON "trainer_groups"("gymId", "name");

-- CreateIndex
CREATE INDEX "trainer_group_members_memberId_idx" ON "trainer_group_members"("memberId");

-- CreateIndex
CREATE INDEX "gym_members_invitedEmail_idx" ON "gym_members"("invitedEmail");

-- CreateIndex
CREATE UNIQUE INDEX "gym_members_gymId_invitedEmail_role_key" ON "gym_members"("gymId", "invitedEmail", "role");

-- AddForeignKey
ALTER TABLE "trainer_groups" ADD CONSTRAINT "trainer_groups_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "gyms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_groups" ADD CONSTRAINT "trainer_groups_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "gym_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_group_members" ADD CONSTRAINT "trainer_group_members_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "trainer_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainer_group_members" ADD CONSTRAINT "trainer_group_members_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "gym_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- A trainer invited only by email has no phone: the email counts as who the row is for.
ALTER TABLE "gym_members" DROP CONSTRAINT "gym_members_has_identity";
ALTER TABLE "gym_members" ADD CONSTRAINT "gym_members_has_identity"
  CHECK ("userId" IS NOT NULL OR "invitedPhone" IS NOT NULL OR "invitedEmail" IS NOT NULL);
