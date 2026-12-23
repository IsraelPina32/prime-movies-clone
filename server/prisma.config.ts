import path from 'node:path';
import dotenv from 'dotenv';
import { defineConfig } from 'prisma/config';

// Local development keeps a single .env at the project root.
dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // Node 24+ runs TypeScript directly, so no extra tool is needed.
    seed: 'node prisma/seed.mts',
  },
  engine: 'classic',
  datasource: {
    // Empty is accepted because "prisma generate" runs in builds without a database.
    url: process.env.DATABASE_URL ?? '',
  },
});
