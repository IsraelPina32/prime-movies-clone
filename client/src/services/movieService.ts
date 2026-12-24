import api from "./api";
import type { Movie } from "../types/movie";

export interface MovieSearchResponse {
  movies: Movie[];
  totalResults: number;
  /** True when nothing matched and these are only titles similar to the search. */
  similar?: boolean;
}

export interface SearchOptions {
  query: string;
  page: number;
  genre?: string;
  year?: string;
  type?: string;
  minRating?: string | number;
  signal?: AbortSignal;
}

export const movieService = {
  // Errors are not caught here, so the screen can tell a failure from an empty result.
  searchMovies: async (options: SearchOptions): Promise<MovieSearchResponse> => {
    const query = options.query?.trim();
    // OMDb cannot filter by genre or rating, so those filters run on the database.
    const needsDatabase = !query || Boolean(options.genre || options.minRating);
    const params = {
      page: options.page || 1,
      year: options.year || undefined,
      type: options.type || undefined,
    };

    const response = needsDatabase
      ? await api.get<MovieSearchResponse>('/movies/local/filtered', {
          params: {
            ...params,
            title: query || undefined,
            genre: options.genre || undefined,
            minRating: options.minRating || undefined,
          },
          signal: options.signal,
        })
      : await api.get<MovieSearchResponse>('/movies', {
          params: { ...params, query },
          signal: options.signal,
        });

    return response.data;
  },

  getMovieDetails: async (id: string) => {
    try {
      const response = await api.get(`/movies/${id}`);
      return response.data;
    } catch (error) {
      console.error("Failed to request the details endpoint:", error);
      throw error;
    }
  }
};