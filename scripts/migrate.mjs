// Creates or updates the tables in the database from .env.local.
import { existsSync, mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.DATABASE_URL || "file:.data/links.db";
if (url.startsWith("file:.data/")) mkdirSync(".data", { recursive: true });
const client = createClient({ url, authToken: process.env.DATABASE_TOKEN });
await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
client.close();
console.info("The database is ready.");
