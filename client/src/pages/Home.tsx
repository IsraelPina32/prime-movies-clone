import { Link } from "react-router-dom";
import { useMovieContext } from "../hooks/useMovieContext";
import { useFavorites } from "../hooks/useFavorites";
import { Pagination } from "../components/Pagination";
import { MovieList } from "../components/movies/MovieList";
import { MovieCard } from "../components/movies/MovieCard";
import { ErrorState } from "../components/ui/ErrorState";

const RECENT_FAVORITES_LIMIT = 10;

export const Home = () => {
  const { 
    movies, 
    setMovies, 
    searchTerm, 
    currentPage, 
    setCurrentPage, 
    totalResults, 
    loading, 
    error,
    retrySearch,
    showingSimilar,
    selectedRating,
    selectedGenre,
    selectedYear,
    selectedType
  } = useMovieContext();

  const { favorites } = useFavorites();
  // New favorites are added to the end of the list, so the latest ones come last.
  const recentFavorites = favorites.slice(-RECENT_FAVORITES_LIMIT).reverse();

  const hasFilters = Boolean(selectedGenre || selectedYear || selectedType || selectedRating);
  // While searching, favorites are hidden so they do not push the results down.
  const showFavorites = favorites.length > 0 && !searchTerm.trim() && !hasFilters;

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="max-w-[1440px] mx-auto px-10 py-6 space-y-12">
     
      {showFavorites && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-white">Meus Favoritos</h2>
            <Link to="/favorites" className="text-prime-blue font-semibold hover:underline">
              Ver todos ({favorites.length})
            </Link>
          </div>
          <div className="bg-white/5 rounded-2xl p-6 border border-white/5">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 sm:gap-10">
              {recentFavorites.map((movie) => (
                <MovieCard key={movie.imdbID} movie={movie} />
              ))}
            </div>
          </div>
        </section>
      )}

    
      <section>
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-primary"></div>
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={retrySearch} />
        ) : movies.length > 0 ? (
          <>
            {showingSimilar && (
              <p className="mb-6 text-gray-400">
                Nenhum resultado para <strong className="text-white">"{searchTerm}"</strong>. Veja títulos parecidos:
              </p>
            )}

            <MovieList movies={movies} onReorder={setMovies} />

            <div className="mt-8 border-t border-white/5 pt-8">
              <Pagination
                currentPage={currentPage}
                totalResults={totalResults}
                onPageChange={handlePageChange}
              />
            </div>
          </>
        ) : (
          (searchTerm || hasFilters) && !loading && (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-4 bg-white/5 rounded-2xl border border-dashed border-white/10">
              <div className="text-5xl opacity-50">D:</div>
              <h3 className="text-xl font-bold text-white">
                Nenhum resultado encontrado{searchTerm ? ` para "${searchTerm}"` : ' com esses filtros'}
              </h3>
              {selectedRating > 0 && (
                <p className="text-gray-400 max-w-md px-6">
                  Tente reduzir o filtro de nota mínima (atualmente ≥ {selectedRating}) ou buscar por outro termo.
                </p>
              )}
            </div>
          )
        )}
      </section>
    </main>
  );
};
