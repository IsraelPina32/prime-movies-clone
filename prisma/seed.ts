import { PrismaClient } from '@prisma/client';
import axios from 'axios';

const prisma = new PrismaClient();


const MOVIE_TITLES = [
  'The Matrix', 'Inception', 'Interstellar', 'Gladiator', 
  'The Dark Knight', 'Pulp Fiction', 'Avatar', 'The Avengers',
  'Spirited Away', 'Parasite', 'Whiplash', 'The Prestige'
];

const OMDB_API_KEY = process.env.OMDB_API_KEY; 

async function main() {
  console.log('🚀 Iniciando sincronização com a API da OMDb...');

  for (const title of MOVIE_TITLES) {
    try {
   
      const response = await axios.get(`http://www.omdbapi.com/?s=${encodeURIComponent(title)}&apikey=${OMDB_API_KEY}`);
      const data = response.data;

      if (data.Response === 'False') {
        console.warn(`⚠️ Filme não encontrado na OMDb: ${title}`);
        continue;
      }

      
      const genresArray = data.Genre 
        ? data.Genre.split(',').map((g: string) => g.trim()) 
        : [];

      
      const rating = data.imdbRating && data.imdbRating !== 'N/A' 
        ? parseFloat(data.imdbRating) 
        : null;

      const year = data.Year ? parseInt(data.Year.substring(0, 4), 10) : null;


      await prisma.movies.upsert({
        where: { imdb_id: data.imdbID },
        update: {
          title: data.Title,
          year: year,
          genres: genresArray,
          imdb_rating: rating,
          poster_url: data.Poster !== 'N/A' ? data.Poster : null,
        },
        create: {
          imdb_id: data.imdbID,
          title: data.Title,
          year: year,
          genres: genresArray,
          imdb_rating: rating,
          poster_url: data.Poster !== 'N/A' ? data.Poster : null,
        },
      });

      console.log(`✅ Sincronizado: ${data.Title} | Gêneros: ${JSON.stringify(genresArray)}`);
    } catch (error) {
      console.error(`❌ Erro ao processar o filme ${title}:`, error);
    }
  }

  console.log('🏁 População do banco concluída com sucesso!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });