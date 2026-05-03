import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Resolve DB path relative to the workspace root (two levels up from lib/db/src/)
const workspaceRoot = path.resolve(__dirname, "..", "..", "..");
const defaultDbPath = `file:${path.join(workspaceRoot, "taskflow.db")}`;
const dbUrl = process.env.DATABASE_URL || defaultDbPath;

const client = createClient({ url: dbUrl });

export const db = drizzle(client, { schema });

export * from "./schema";
