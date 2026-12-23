import axios from "axios";
import type { movies, Prisma } from "@prisma/client";
import { OMDBMovieRaw, Movie } from "../interfaces/movie.interfaces";
import { config } from "../config/env";
import { prisma } from "../config/database";

interface MovieFilterDto {
    title?: string;
    genre?: string;
    year?: string;
    type?: string;
    minRating?: string | number;
    page?: number;
}

export interface MovieSearchResponse {
    movies: Movie[];
    totalResults: number;
}

const MAX_OMDB_PAGE = 100;
// Shorter than the client timeout (10s), so the database fallback can still answer.
const OMDB_TIMEOUT_MS = 4000;

export class MovieService {
    private readonly baseUrl = config.omdb.baseUrl;
    private readonly apiKey = config.omdb.apiKey;
    private readonly PAGE_SIZE = 10; 

    /**
     * Cache-aside search: OMDb is queried only the first time a search is made.
     * Afterwards the same search is answered by the database.
     */
    async searchMovies(query: string, page: number = 1, year?: string, type?: string): Promise<MovieSearchResponse> {
        const searchKey = {
            term: this.normalizeTerm(query),
            page: Math.min(Math.max(Math.trunc(page) || 1, 1), MAX_OMDB_PAGE),
            year: year?.trim() || '',
            type: type?.trim() || '',
        };

        const storedSearch = await prisma.searches.findUnique({
            where: { term_page_year_type: searchKey },
        });

        if (storedSearch) {
            return {
                movies: await this.collectMovies(storedSearch.imdb_ids),
                totalResults: storedSearch.total_results,
            };
        }

        let searchData: any;
        try {
            searchData = await this.requestOmdb({
                s: searchKey.term,
                page: searchKey.page,
                y: searchKey.year || undefined,
                type: searchKey.type || undefined,
            });
        } catch (error: any) {
            console.error("⚠️ [OMDB FALLBACK] Falha na API externa, usando banco local:", error.message);
            const stored = await this.queryStoredMovies({
                title: searchKey.term,
                page: searchKey.page,
                year: searchKey.year,
                type: searchKey.type,
            });
            // With nothing stored, "no results" would be false: the movie may exist in OMDb.
            if (stored.totalResults === 0) throw error;
            return stored;
        }

        // Empty searches are not stored: the movie may be added to OMDb later.
        if (searchData.Response !== "True" || !Array.isArray(searchData.Search)) {
            console.warn(`[OMDB] Sem resultados para "${searchKey.term}":`, searchData.Error);
            return { movies: [], totalResults: 0 };
        }

        // OMDb sometimes repeats a movie within the same page.
        const results = [...new Map<string, OMDBMovieRaw>(
            searchData.Search.map((item: OMDBMovieRaw) => [item.imdbID, item])
        ).values()];
        const imdbIds = results.map((item) => item.imdbID);

        // Save the basic data first, so no movie is lost if its details fail.
        await prisma.movies.createMany({
            data: results.map((item) => this.toBasicRecord(item)),
            skipDuplicates: true,
        });

        const movies = await this.collectMovies(imdbIds);
        const totalResults = Number(searchData.totalResults) || movies.length;
        const search = { imdb_ids: imdbIds, total_results: totalResults };

        await prisma.searches.upsert({
            where: { term_page_year_type: searchKey },
            update: search,
            create: { ...searchKey, ...search },
        });

        return { movies, totalResults };
    }

    /** Loads stored movies in the given order, fetching only the missing details. */
    private async collectMovies(imdbIds: string[]): Promise<Movie[]> {
        const stored = await prisma.movies.findMany({ where: { imdb_id: { in: imdbIds } } });
        const byId = new Map(stored.map((movie) => [movie.imdb_id, movie]));

        const movies = await Promise.all(imdbIds.map(async (id) => {
            const movie = byId.get(id);
            if (!movie || movie.details_fetched_at) return movie;

            try {
                return (await this.fetchAndStoreDetails(id)) ?? movie;
            } catch (error: any) {
                // Keep the basic data; the details are tried again next time.
                console.error(`❌ Erro no item ${id}:`, error.message);
                return movie;
            }
        }));

        return movies
            .filter((movie): movie is movies => Boolean(movie))
            .map((movie) => this.transformModelToDto(movie));
    }

    /** Fetches one movie from OMDb and saves it. Returns null if OMDb does not have it. */
    private async fetchAndStoreDetails(id: string): Promise<movies | null> {
        const data = await this.requestOmdb({ i: id, plot: 'full' });
        if (data.Response === "False") return null;

        const record = {
            ...this.toBasicRecord(data),
            imdb_id: id,
            genres: this.optional(data.Genre)?.split(",").map((g: string) => g.trim()) ?? ["Uncategorized"],
            imdb_rating: parseFloat(data.imdbRating) || null,
            plot: this.optional(data.Plot),
            director: this.optional(data.Director),
            actors: this.optional(data.Actors),
            writer: this.optional(data.Writer),
            runtime: this.optional(data.Runtime),
            released: this.optional(data.Released),
            last_updated: new Date(),
            details_fetched_at: new Date(),
        };

        return prisma.movies.upsert({
            where: { imdb_id: id },
            update: record,
            create: record,
        });
    }

    private async requestOmdb(params: Record<string, string | number | undefined>): Promise<any> {
        if (!this.apiKey) {
            throw new Error('OMDB API key is not set.');
        }

        const { data } = await axios.get(this.baseUrl, {
            params: { apikey: this.apiKey, ...params },
            timeout: OMDB_TIMEOUT_MS,
        });
        return data;
    }

    /** OMDb uses the text "N/A" for missing values; the database uses null. */
    private optional(value?: string): string | null {
        return value && value !== "N/A" ? value : null;
    }

    private toBasicRecord(item: OMDBMovieRaw) {
        return {
            imdb_id: item.imdbID,
            title: item.Title,
            year: parseInt(item.Year, 10) || null,
            type: this.optional(item.Type),
            poster_url: this.optional(item.Poster),
        };
    }

    /** Filters the stored movies. With a title, that search is collected from OMDb first. */
    async getFilteredMovies(filters: MovieFilterDto): Promise<MovieSearchResponse> {
        const title = filters.title?.trim();
        if (title) {
            await this.searchMovies(title, 1, filters.year, filters.type);
        }
        return this.queryStoredMovies(filters);
    }

    private async queryStoredMovies({ title, genre, year, type, minRating, page = 1 }: MovieFilterDto): Promise<MovieSearchResponse> {
        const conditions: Prisma.moviesWhereInput[] = [];

        const cleanedTitle = title?.trim();
        if (cleanedTitle) {
            // OMDb matches more loosely than "contains" ("spider man" finds "Spider-Man"),
            // so the results of the collected searches are included too.
            const searches = await prisma.searches.findMany({
                where: { term: this.normalizeTerm(cleanedTitle) },
                select: { imdb_ids: true },
            });
            conditions.push({
                OR: [
                    { title: { contains: cleanedTitle, mode: 'insensitive' } },
                    { imdb_id: { in: searches.flatMap((search) => search.imdb_ids) } },
                ],
            });
        }

        if (genre?.trim()) {
            conditions.push({ genres: { has: genre.trim() } });
        }

        if (Number(year)) {
            conditions.push({ year: Number(year) });
        }

        if (type?.trim()) {
            conditions.push({ type: type.trim() });
        }

        if (Number(minRating) > 0) {
            conditions.push({ imdb_rating: { gte: Number(minRating) } });
        }

        const where: Prisma.moviesWhereInput = { AND: conditions };
        const currentPage = Math.max(Math.trunc(page) || 1, 1);

        const [dbMovies, totalCount] = await prisma.$transaction([
            prisma.movies.findMany({
                where,
                // The id breaks rating ties, so no movie repeats or is skipped between pages.
                orderBy: [{ imdb_rating: { sort: "desc", nulls: "last" } }, { imdb_id: "asc" }],
                skip: (currentPage - 1) * this.PAGE_SIZE,
                take: this.PAGE_SIZE,
            }),
            prisma.movies.count({ where })
        ]);

        return {
            movies: dbMovies.map(movie => this.transformModelToDto(movie)),
            totalResults: totalCount
        };
    }

    private normalizeTerm(term: string): string {
        return term.trim().replace(/\s+/g, ' ').toLowerCase();
    }

    async getMovieDetails(id: string): Promise<Movie | null> {
        const stored = await prisma.movies.findUnique({ where: { imdb_id: id } });
        if (stored?.details_fetched_at) return this.transformModelToDto(stored);

        try {
            const movie = (await this.fetchAndStoreDetails(id)) ?? stored;
            return movie ? this.transformModelToDto(movie) : null;
        } catch (error: any) {
            console.error("Error fetching movie details:", error.message);
            if (stored) return this.transformModelToDto(stored);
            throw error;
        }
    }

    private transformModelToDto(movie: movies): Movie {
        return {
            id: movie.imdb_id,
            title: movie.title,
            year: movie.year?.toString() || 'N/A',
            poster: movie.poster_url || '',
            imdbRating: movie.imdb_rating?.toString() || 'N/A',
            genre: movie.genres.join(", ") || 'N/A',
            type: movie.type || 'movie',
            runtime: movie.runtime || 'N/A',
            plot: movie.plot || '',
            director: movie.director || 'N/A',
            actors: movie.actors || 'N/A',
            writer: movie.writer || 'N/A',
            released: movie.released || 'N/A',
        };
    }
}
