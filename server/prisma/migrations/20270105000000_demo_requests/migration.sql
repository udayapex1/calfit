-- Demo requests from the public form on the website.
-- CreateEnum
CREATE TYPE "DemoRequestStatus" AS ENUM ('NEW', 'CONTACTED', 'CLOSED');

-- CreateTable
CREATE TABLE "demo_requests" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "gymName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "city" TEXT,
    "members" TEXT,
    "message" TEXT,
    "source" TEXT,
    "status" "DemoRequestStatus" NOT NULL DEFAULT 'NEW',
    "adminNote" TEXT,
    "ipHash" TEXT,
    "contactedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "demo_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "demo_requests_status_createdAt_idx" ON "demo_requests"("status", "createdAt");

-- CreateIndex
CREATE INDEX "demo_requests_ipHash_createdAt_idx" ON "demo_requests"("ipHash", "createdAt");

-- CreateIndex
CREATE INDEX "demo_requests_phone_createdAt_idx" ON "demo_requests"("phone", "createdAt");
