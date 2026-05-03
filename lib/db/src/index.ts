import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Navigate from lib/db/src/ up to workspace root
const workspaceRoot = path.resolve(__dirname, "..", "..", "..");
const dbUrl = process.env.DATABASE_URL || `file:${path.join(workspaceRoot, "taskflow.db")}`;

const client = createClient({ url: dbUrl });

export const db = drizzle(client, { schema });

export * from "./schema";
