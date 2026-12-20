-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'LIFT_REVIEWED';

-- CreateEnum
CREATE TYPE "LiftStatus" AS ENUM ('SELF_REPORTED', 'PENDING', 'VERIFIED', 'REJECTED');

-- CreateTable
CREATE TABLE "lifts" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "workoutId" UUID NOT NULL,
    "gymId" UUID,
    "exercise" TEXT NOT NULL,
    "weightKg" DECIMAL(6,2) NOT NULL,
    "reps" INTEGER NOT NULL,
    "performedOn" DATE NOT NULL,
    "status" "LiftStatus" NOT NULL DEFAULT 'SELF_REPORTED',
    "verificationRequestedAt" TIMESTAMP(3),
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lifts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lifts_userId_exercise_idx" ON "lifts"("userId", "exercise");

-- CreateIndex
CREATE INDEX "lifts_gymId_exercise_weightKg_idx" ON "lifts"("gymId", "exercise", "weightKg" DESC);

-- CreateIndex
CREATE INDEX "lifts_gymId_status_idx" ON "lifts"("gymId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "lifts_workoutId_exercise_key" ON "lifts"("workoutId", "exercise");

-- AddForeignKey
ALTER TABLE "lifts" ADD CONSTRAINT "lifts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lifts" ADD CONSTRAINT "lifts_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "workout_logs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
