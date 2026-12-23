-- AlterTable
ALTER TABLE "movies" ADD COLUMN     "actors" TEXT,
ADD COLUMN     "details_fetched_at" TIMESTAMP(6),
ADD COLUMN     "director" TEXT,
ADD COLUMN     "plot" TEXT,
ADD COLUMN     "released" VARCHAR(20),
ADD COLUMN     "runtime" VARCHAR(20),
ADD COLUMN     "type" VARCHAR(20),
ADD COLUMN     "writer" TEXT;
