import api from "./api";
import type { Movie } from "../types/movie";

export interface MovieSearchResponse {
  movies: Movie[];
  totalResults: number;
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
  searchMovies: async (options: SearchOptions): Promise<MovieSearchResponse> => {
    try {
      const query = options.query?.trim();
      // OMDb cannot filter by genre or rating, so those filters run on the database.
      const needsDatabase = !query || Boolean(options.genre || options.minRating);
      const currentPage = options.page || 1;

    
      if (!needsDatabase) {
        const response = await api.get<MovieSearchResponse>('/movies', {
          params: {
            query,
            page: currentPage,
            year: options.year || undefined,
            type: options.type || undefined
          },
          signal: options.signal
        });
        return response.data; 
      }

     
      const response = await api.get<MovieSearchResponse>('/movies/local/filtered', {
        params: {
          title: query || undefined,
          genre: options.genre || undefined,
          year: options.year || undefined,
          type: options.type || undefined,
          minRating: options.minRating || undefined,
          page: currentPage,
        },
        signal: (options).signal
      });

      return response.data;
    } catch (error) {
      console.error('Failed to request the search endpoint:', error);
      return { movies: [], totalResults: 0 };
    }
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