-- AlterTable
ALTER TABLE "post_media" ADD COLUMN     "publicId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "avatarPublicId" TEXT;

-- CreateTable
CREATE TABLE "media_uploads" (
    "publicId" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usedAt" TIMESTAMP(3),
    "deleteAt" TIMESTAMP(3),

    CONSTRAINT "media_uploads_pkey" PRIMARY KEY ("publicId")
);

-- CreateIndex
CREATE INDEX "media_uploads_userId_createdAt_idx" ON "media_uploads"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "media_uploads_deleteAt_idx" ON "media_uploads"("deleteAt");

-- CreateIndex
CREATE UNIQUE INDEX "post_media_publicId_key" ON "post_media"("publicId");

