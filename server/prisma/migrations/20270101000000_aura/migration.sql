-- CreateEnum
CREATE TYPE "StrengthFormula" AS ENUM ('MEN', 'WOMEN');

-- CreateEnum
CREATE TYPE "AlertMode" AS ENUM ('EVERYONE', 'CHOSEN', 'NONE');

-- AlterTable
ALTER TABLE "notification_settings" ADD COLUMN     "alertGymIds" UUID[] DEFAULT ARRAY[]::UUID[],
ADD COLUMN     "alertGyms" "AlertMode" NOT NULL DEFAULT 'EVERYONE',
ADD COLUMN     "alertPeople" "AlertMode" NOT NULL DEFAULT 'EVERYONE',
ADD COLUMN     "alertPeopleIds" UUID[] DEFAULT ARRAY[]::UUID[],
ADD COLUMN     "quietHours" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "bodyWeightKg" DECIMAL(5,1),
ADD COLUMN     "cityBoard" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "strengthBoard" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "strengthFormula" "StrengthFormula",
ADD COLUMN     "volumeBoard" BOOLEAN NOT NULL DEFAULT false;

