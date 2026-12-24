import { createContext, useState, type ReactNode, useEffect, useMemo, useCallback, useRef } from "react";
import { useDebounce } from "../hooks/useDebounce";
import { movieService } from "../services/movieService";
import type { Movie } from "../types/movie";

interface MovieContextData {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  movies: Movie[];
  setMovies: (movies: Movie[]) => void;
  loading: boolean;
  error: string | null;
  retrySearch: () => void;
  showingSimilar: boolean;
  selectedGenre: string;
  setSelectedGenre: (value: string) => void;
  selectedYear: string;
  setSelectedYear: (value: string) => void;
  selectedType: '' | 'movie' | 'series';
  setSelectedType: (value: '' | 'movie' | 'series') => void;
  selectedRating: number;
  setSelectedRating: (value: number) => void;
  searchMovies: (options: SearchOptions) => Promise<void>;
  currentPage: number;
  setCurrentPage: (page: number) => void;
  totalResults: number;
}

interface SearchOptions {
  query: string;
  genre?: string;
  year?: string;
  page?: number;
  type?: string;
  minRating?: string | number; 
}

interface RawMovieItem {
  imdbID?: string;
  id?: string;
  _id?: string;
  Title?: string;
  title?: string;
  Year?: string;
  year?: string;
  Type?: string;
  type?: string;
  Poster?: string | null; 
  poster?: string | null; 
  imdbRating?: string;
  rating?: string;
  Rating?: string;
  Rated?: string;
  rated?: string;
}

export const MovieContext = createContext<MovieContextData>({} as MovieContextData);

export const MovieProvider = ({ children }: { children: ReactNode }) => {
  const [searchTerm, setSearchTerm] = useState(() => localStorage.getItem('@PrimeSearch:searchTerm') || '');
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [showingSimilar, setShowingSimilar] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  const [selectedGenre, setSelectedGenre] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedType, setSelectedType] = useState<'' | 'movie' | 'series'>('');
  const [selectedRating, setSelectedRating] = useState<number>(0);

  const debouncedTerm = useDebounce(searchTerm, 500);
  const prevFilters = useRef({ term: '', genre: '', year: '', type: '', rating: 0 });
  const fetchMovies = useCallback(async (
    { query, genre = '', year = '', page = 1, type, minRating }: SearchOptions, 
    signal?: AbortSignal
  ) => {
    if (!query.trim() && !genre && !year && !type && !minRating) {
      setMovies([]);
      setTotalResults(0);
      return;
    }

    setLoading(true);
    setError(null);
    setShowingSimilar(false);
    try {
     
      const response = await movieService.searchMovies({ 
        query, genre, year, page, type, minRating, 
        ...(signal ? { signal } : {}) 
      } as any);

     
      if (signal?.aborted) return;

      if (response && Array.isArray(response.movies)) {
        const mappedMovies: Movie[] = response.movies.map((item: RawMovieItem) => ({
          id: item.imdbID || item.id || item._id,
          imdbID: item.imdbID || item.id || '',
          Title: item.Title || item.title || 'Sem título',
          Year: item.Year || item.year || 'N/A',
          Type: item.Type || item.type || 'movie',
          Poster: item.Poster || item.poster || null,
          imdbRating: item.imdbRating || item.rating || 'N/A',
          Rating: item.Rating || item.rating || 'N/A',
          Rated: item.Rated || item.rated || 'N/A',
        } as Movie));

        setMovies(mappedMovies);
        setTotalResults(Number(response.totalResults || 0));
        setShowingSimilar(Boolean(response.similar));
      } else {
        setMovies([]);
        setTotalResults(0);
      }
    } catch (error: any) {
      if (error.name === 'CanceledError' || error.name === 'AbortError') return;
      console.error("Erro in process...:", error);
      setError("Não foi possível carregar os filmes. Tente novamente em instantes.");
      setMovies([]);
      setTotalResults(0);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const term = debouncedTerm.trim();
  
    const filtersChanged = 
      prevFilters.current.term !== term ||
      prevFilters.current.genre !== selectedGenre ||
      prevFilters.current.year !== selectedYear ||
      prevFilters.current.type !== selectedType ||
      prevFilters.current.rating !== selectedRating;
  
    if (filtersChanged && currentPage !== 1) {
      setCurrentPage(1);
      prevFilters.current = { term, genre: selectedGenre, year: selectedYear, type: selectedType, rating: selectedRating };
      return; 
    }
  
    prevFilters.current = { term, genre: selectedGenre, year: selectedYear, type: selectedType, rating: selectedRating };
  
    if (term) {
      localStorage.setItem('@PrimeSearch:searchTerm', term);
    } else if (!selectedGenre && !selectedYear && !selectedType && !selectedRating) {
      setError(null);
      setMovies([]);
      setTotalResults(0);
      return;
    }

    const controller = new AbortController();
  
    fetchMovies({
      query: term,
      genre: selectedGenre || undefined,
      year: selectedYear || undefined,
      type: selectedType || undefined,
      page: currentPage,
      minRating: selectedRating > 0 ? selectedRating : undefined
    }, controller.signal); 
  
    return () => {
      controller.abort(); 
    };
  }, [debouncedTerm, selectedGenre, selectedYear, selectedType, selectedRating, currentPage, retryCount, fetchMovies]);

  // Changing the count runs the search effect again with the current filters.
  const retrySearch = useCallback(() => setRetryCount((count) => count + 1), []);

  const value = useMemo(() => ({
    searchTerm, setSearchTerm, movies, setMovies, loading, error, retrySearch, showingSimilar, searchMovies: fetchMovies, selectedGenre, setSelectedGenre, selectedYear, setSelectedYear, selectedType, setSelectedType, selectedRating, setSelectedRating, currentPage, setCurrentPage, totalResults
  }), [searchTerm, movies, loading, error, retrySearch, showingSimilar, fetchMovies, selectedGenre, selectedYear, selectedType, selectedRating, currentPage, totalResults]);

  return (
    <MovieContext.Provider value={value}>
      {children}
    </MovieContext.Provider>
  );
};