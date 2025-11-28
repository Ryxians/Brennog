import 'dotenv/config';
import { drizzle } from "drizzle-orm/mysql2";
import {z} from "zod";

const dbUrl = z.string().parse(process.env.DATABASE_URL)

export const db = drizzle(dbUrl);
