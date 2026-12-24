import { mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

import * as schema from "./schema";

const url = process.env.DATABASE_URL || "file:.data/links.db";
if (url.startsWith("file:.data/")) mkdirSync(".data", { recursive: true });

export const db = drizzle(
  createClient({ url, authToken: process.env.DATABASE_TOKEN }),
  { schema },
);
