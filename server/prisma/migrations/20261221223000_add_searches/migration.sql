-- CreateTable
CREATE TABLE "searches" (
    "term" TEXT NOT NULL,
    "page" INTEGER NOT NULL,
    "year" VARCHAR(10) NOT NULL DEFAULT '',
    "type" VARCHAR(20) NOT NULL DEFAULT '',
    "imdb_ids" TEXT[],
    "total_results" INTEGER NOT NULL,
    "fetched_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "searches_pkey" PRIMARY KEY ("term","page","year","type")
);

