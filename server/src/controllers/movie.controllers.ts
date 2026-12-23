import { Request, Response } from "express";
import { MovieService } from "../services/movie.services";

const movieService = new MovieService();

export class MovieController {
   
    async search(req: Request, res: Response): Promise<Response> {
        try {
            const { query, page, year, type } = req.query;

            if (!query) {
                return res.status(400).json({ error: "O parâmetro 'query' é obrigatório para a busca." });
            }

            const result = await movieService.searchMovies(
                String(query),
                page ? Number(page) : 1,
                year ? String(year) : undefined,
                type ? String(type) : undefined
            );

            return res.json(result);
        } catch (error: any) {
            console.error("Search Controller Error:", error.message);
            return res.status(500).json({ error: "Erro interno ao processar a busca de filmes." });
        }
    }

    async getFiltered(req: Request, res: Response): Promise<Response> {
        try {
            const { title, query, genre, year, type, minRating, page } = req.query;
            const searchTerms = title || query;
            
            const movies = await movieService.getFilteredMovies({
                title: searchTerms ? String(searchTerms) : undefined,
                genre: genre ? String(genre) : undefined,
                year: year ? String(year) : undefined,
                type: type ? String(type) : undefined,
                minRating: minRating ? String(minRating) : undefined,
                page: page ? Number(page) : 1
            });

            return res.json(movies);
        } catch (error: any) {
            console.error("Filtered Controller Error:", error.message);
            return res.status(500).json({ error: "Erro interno ao filtrar filmes no banco de dados." });
        }
    }

    async getDetails(req: Request, res: Response): Promise<Response> {
        try {
            const { id } = req.params;

            if (!id) {
                return res.status(400).json({ error: "O parâmetro 'id' é obrigatório." });
            }
            
            const movie = await movieService.getMovieDetails(String(id));

            if (!movie) {
                return res.status(404).json({ error: "Filme não encontrado na base de dados local ou externa." });
            }

            return res.json(movie);
        } catch (error: any) {
            console.error("Details Controller Error:", error.message);
            return res.status(500).json({ error: "Erro interno ao buscar detalhes do filme." });
        }
    }
}