-- Gym photos uploaded by owners (Cloudinary).
ALTER TABLE "gym_photos" ADD COLUMN "publicId" TEXT,
ADD COLUMN "width" INTEGER,
ADD COLUMN "height" INTEGER;
