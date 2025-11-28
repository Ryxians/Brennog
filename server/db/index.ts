import 'dotenv/config';
import { drizzle } from "drizzle-orm/mysql2";
import {z} from "zod";
import {migrate} from "drizzle-orm/mysql2/migrator";

const dbUrl = z.string().parse(process.env.DATABASE_URL)

export const db = drizzle(dbUrl);

await migrate(db, {
    migrationsFolder: 'drizzle'
});