import { Router } from "express";
import { MovieController } from "../controllers/movie.controllers";

const movieRouter = Router();
const movieController = new MovieController();

movieRouter.get("/", (req, res) => movieController.search(req, res));
movieRouter.get("/local/filtered", (req, res) => movieController.getFiltered(req, res));
movieRouter.get("/:id", (req, res) => movieController.getDetails(req, res));

export { movieRouter };
