-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "first_name" VARCHAR(50) NOT NULL,
    "last_name" VARCHAR(50) NOT NULL,
    "email" VARCHAR(100) NOT NULL,
    "password_hash" VARCHAR(100) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movies" (
    "imdb_id" VARCHAR(20) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "year" INTEGER,
    "genres" TEXT[],
    "imdb_rating" DECIMAL(3,1),
    "poster_url" TEXT,
    "last_updated" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movies_pkey" PRIMARY KEY ("imdb_id")
);

-- CreateIndex
CREATE INDEX "idx_movies_genres" ON "movies" USING GIN ("genres");

-- CreateIndex
CREATE INDEX "idx_movies_rating" ON "movies"("imdb_rating");
