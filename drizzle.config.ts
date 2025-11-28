import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';
import {z} from "zod";

const dbUrl = z.string().parse(process.env.DATABASE_URL)

export default defineConfig({
    out: './drizzle',
    schema: './server/db/schema.ts',
    dialect: 'mysql',
    dbCredentials: {
        url: dbUrl,
    },
});
