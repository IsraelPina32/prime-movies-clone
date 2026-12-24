# Prime Movies Clone

Movie discovery app: a React client and an Express API that searches OMDb and
stores the results in PostgreSQL.

## Current goal

Continue the existing app: finish the PostgreSQL integration, then evolve it.
Do not rewrite from scratch.

The database is filled by user searches (cache-aside): a movie is collected from
OMDb the first time it is needed, saved in PostgreSQL, and served from there
afterwards. Never fetch a movie again once its details are stored.
`movies.details_fetched_at` marks that; null means details are still missing.
The `searches` table remembers which searches (term, page, year, type) were already
collected and their result ids, so a repeated search never reaches OMDb.
Empty results are not remembered.

## Stack

- **Client** (`client/`): React 19, TypeScript, Vite 7, Tailwind CSS 3, React Router 7, Axios, Framer Motion
- **Server** (`server/`): Node, Express 5, TypeScript, Helmet, CORS, express-rate-limit
- **Database** (`server/prisma/`): PostgreSQL 15 in Docker, Prisma 6
- **External API**: OMDb
- **Deploy**: Vercel configs at the root, in `client/` and in `server/`

## Commands

Dependencies are installed separately in the root, `client/` and `server/`.

```bash
docker start prisma                           # PostgreSQL on host port 5433 (see Known issues)
cd server && npx prisma generate              # Prisma commands run from server/; npm install also generates
cd server && npx prisma db seed               # optional: 12 starter movies, skips stored ones
npm run dev                                   # API on 3001 (or PORT), client on 5173
npm run build                                 # server, then client
npm run lint --prefix client
cd server && npx tsc --noEmit                 # server type check
cd client && npx tsc --noEmit -p tsconfig.app.json
```

There are no automated tests yet. Apply migrations with `npx prisma migrate deploy` in `server/`;
never accept a `migrate dev` reset, because it erases the collected movies.

## Environment

Root `.env` (git-ignored): `PORT`, `NODE_ENV`, `OMDB_API_KEY`, `DATABASE_URL`.
Optional: `OMDB_BASE_URL`, `ALLOWED_ORIGINS`; `VITE_API_URL` for the client.
The OMDb key belongs to the server only: never give it a `VITE_` or `API_`
prefix, because Vite exposes both to the browser.

## Architecture

Server flow: `router/` -> `controllers/` -> `services/` -> Prisma / OMDb.

| Endpoint | Behavior |
| :-- | :-- |
| `GET /api/movies?query=` | Answers from the database; a new search is collected from OMDb first. Falls back to the database if OMDb fails |
| `GET /api/movies/local/filtered` | Filters the database by title, genre, year, type and minimum rating; a title is collected from OMDb first |
| `GET /api/movies/:id` | Answers from the database; missing details are collected from OMDb first |

- The API returns lowercase fields (`id`, `title`); the client uses OMDb-style
  fields (`imdbID`, `Title`). `MovieContext` maps the search results.
- `MovieContext` owns search, filters and pagination (10 per page on both sides). Filter components only set state; they never fetch.
- OMDb cannot filter by genre or rating: the client uses `/local/filtered` whenever one of them is set or there is no search text.
- When a search finds nothing, the API answers with similar stored titles (`similar: true`), using the PostgreSQL extension `pg_trgm`. Only stored movies can be suggested.
- `FavoritesContext` is the only owner of favorites (browser `localStorage`, key `@Movies:favorites`). Home shows the 10 latest, and only when there is no search or filter.
- In `server/src/`, use relative imports: Vercel compiles `src/server.ts` itself and `@/` aliases are not guaranteed to work there.
- Vercel builds the API with `server/` as its root, so everything it needs must be inside `server/`. It detects Express from the default export of `src/server.ts`; do not add catch-all rewrites, they replace the request path and cause 404s.
- `server/prisma/seed.mts` repeats the OMDb field mapping of `fetchAndStoreDetails`; change both together.

## Known issues

Remove each entry once it is fixed.

- The collected movies are in the existing `prisma` container (`docker start prisma`), on an anonymous volume. The volume in `docker-compose.yml` is empty. Do not remove that container before moving its data.

- With genre or rating plus search text, only page 1 of that search is collected, so later OMDb pages are missing from the filtered results until someone opens them.
- A first-time search makes up to 11 OMDb requests (1 list + details of movies not stored yet).
- `movies.year` keeps only the first year, so a series shows `2011` instead of `2011–2019`.
- The root `package.json` lists transitive packages as direct dependencies.
- The root `vercel.json` builds only the client; the API is a separate Vercel project rooted at `server/`. It needs `DATABASE_URL` (cloud PostgreSQL) and `OMDB_API_KEY`.
- The `users` table is not used by any code.
- `README.md` is outdated (`VITE_OMDB_API_KEY`, MongoDB, no Docker/Prisma setup).
