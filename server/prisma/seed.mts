import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import axios from 'axios';

dotenv.config({ path: new URL('../../.env', import.meta.url), quiet: true });

const prisma = new PrismaClient();

// IMDb ids are used instead of titles because a title can match the wrong movie.
const MOVIES = [
  { id: 'tt0133093', title: 'The Matrix' },
  { id: 'tt1375666', title: 'Inception' },
  { id: 'tt0816692', title: 'Interstellar' },
  { id: 'tt0172495', title: 'Gladiator' },
  { id: 'tt0468569', title: 'The Dark Knight' },
  { id: 'tt0110912', title: 'Pulp Fiction' },
  { id: 'tt0499549', title: 'Avatar' },
  { id: 'tt0848228', title: 'The Avengers' },
  { id: 'tt0245429', title: 'Spirited Away' },
  { id: 'tt6751668', title: 'Parasite' },
  { id: 'tt2582802', title: 'Whiplash' },
  { id: 'tt0482571', title: 'The Prestige' },
];

const OMDB_API_KEY = process.env.OMDB_API_KEY;
const OMDB_BASE_URL = process.env.OMDB_BASE_URL || 'https://www.omdbapi.com/';

/** OMDb uses the text "N/A" for missing values; the database uses null. */
function optional(value?: string): string | null {
  return value && value !== 'N/A' ? value : null;
}

async function fetchMovie(id: string) {
  const { data } = await axios.get(OMDB_BASE_URL, {
    params: { apikey: OMDB_API_KEY, i: id, plot: 'full' },
    timeout: 10_000,
  });
  if (data.Response === 'False') throw new Error(data.Error);

  // Keep these fields in sync with fetchAndStoreDetails in movie.services.ts.
  return {
    imdb_id: id,
    title: data.Title as string,
    year: parseInt(data.Year, 10) || null,
    type: optional(data.Type),
    poster_url: optional(data.Poster),
    genres: optional(data.Genre)?.split(',').map((genre) => genre.trim()) ?? ['Uncategorized'],
    imdb_rating: parseFloat(data.imdbRating) || null,
    plot: optional(data.Plot),
    director: optional(data.Director),
    actors: optional(data.Actors),
    writer: optional(data.Writer),
    runtime: optional(data.Runtime),
    released: optional(data.Released),
    last_updated: new Date(),
    details_fetched_at: new Date(),
  };
}

async function main() {
  if (!OMDB_API_KEY) throw new Error('OMDB_API_KEY não está definida no arquivo .env.');

  // Movies that already have details are skipped, so they do not spend the API key.
  const stored = await prisma.movies.findMany({
    where: { imdb_id: { in: MOVIES.map((movie) => movie.id) }, details_fetched_at: { not: null } },
    select: { imdb_id: true },
  });
  const storedIds = new Set(stored.map((movie) => movie.imdb_id));
  const missing = MOVIES.filter((movie) => !storedIds.has(movie.id));

  console.log(`🚀 ${missing.length} filme(s) para coletar, ${storedIds.size} já no banco.`);

  let failures = 0;
  for (const { id, title } of missing) {
    try {
      const record = await fetchMovie(id);
      await prisma.movies.upsert({ where: { imdb_id: id }, update: record, create: record });
      console.log(`✅ ${record.title} (${record.year})`);
    } catch (error) {
      failures++;
      // Only the message is logged: the full Axios error contains the API key.
      console.error(`❌ ${title}: ${error instanceof Error ? error.message : 'erro desconhecido'}`);
    }
  }

  console.log(`🏁 ${missing.length - failures} salvo(s), ${failures} com falha.`);
  if (failures > 0) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error('❌ O seed parou:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
