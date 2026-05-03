import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Navigate from scripts/src/ up to workspace root
const workspaceRoot = path.resolve(__dirname, "..", "..");
const dbPath = process.env.DATABASE_URL || `file:${path.join(workspaceRoot, "taskflow.db")}`;

console.log(`📂 Database path: ${dbPath}`);

const client = createClient({ url: dbPath });

// Create tables
console.log("🔧 Creating tables...");

await client.executeMultiple(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin', 'manager', 'user')),
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'archived')),
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS project_members (
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'in_progress', 'completed')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high')),
    due_date INTEGER,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
  );
`);

console.log("✅ Tables created!");

// Seed data
console.log("🌱 Seeding demo accounts...");

const seedUsers = [
  { name: "Admin User", email: "admin@taskflow.com", password: "password123", role: "admin" },
  { name: "Sarah Manager", email: "sarah@taskflow.com", password: "password123", role: "manager" },
  { name: "Marcus Dev", email: "marcus@taskflow.com", password: "password123", role: "user" },
  { name: "Priya Dev", email: "priya@taskflow.com", password: "password123", role: "user" },
];

for (const u of seedUsers) {
  const hash = bcrypt.hashSync(u.password, 12);
  const now = Math.floor(Date.now() / 1000);
  await client.execute({
    sql: "INSERT OR IGNORE INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
    args: [u.name, u.email, hash, u.role, now],
  });
  console.log(`  👤 ${u.email} (${u.role})`);
}

// Seed demo project
const existingProject = await client.execute("SELECT id FROM projects LIMIT 1");
if (existingProject.rows.length === 0) {
  console.log("🌱 Seeding demo project...");
  const adminResult = await client.execute({
    sql: "SELECT id FROM users WHERE email = ?",
    args: ["admin@taskflow.com"],
  });

  if (adminResult.rows.length > 0) {
    const adminId = adminResult.rows[0].id as number;
    const now = Math.floor(Date.now() / 1000);

    const projectResult = await client.execute({
      sql: "INSERT INTO projects (name, description, owner_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      args: ["TaskFlow Demo Project", "A sample project to demonstrate TaskFlow features", adminId, "active", now, now],
    });

    const projectId = Number(projectResult.lastInsertRowid);

    // Add all users as members
    const allUsers = await client.execute("SELECT id FROM users");
    for (const user of allUsers.rows) {
      await client.execute({
        sql: "INSERT OR IGNORE INTO project_members (project_id, user_id, joined_at) VALUES (?, ?, ?)",
        args: [projectId, user.id as number, now],
      });
    }

    // Get user IDs for task assignment
    const marcusResult = await client.execute({ sql: "SELECT id FROM users WHERE email = ?", args: ["marcus@taskflow.com"] });
    const priyaResult = await client.execute({ sql: "SELECT id FROM users WHERE email = ?", args: ["priya@taskflow.com"] });
    const marcusId = marcusResult.rows[0]?.id as number | undefined;
    const priyaId = priyaResult.rows[0]?.id as number | undefined;

    const tomorrow = now + 86400;
    const nextWeek = now + 86400 * 7;
    const yesterday = now - 86400;

    const tasks = [
      ["Set up CI/CD pipeline", "Configure GitHub Actions for automated testing and deployment", marcusId, "in_progress", "high", nextWeek],
      ["Design landing page", "Create mockups for the new landing page", priyaId, "pending", "medium", tomorrow],
      ["Write API documentation", "Document all REST endpoints with examples", marcusId, "completed", "low", yesterday],
      ["Fix login bug", "Users unable to login with special characters in password", priyaId, "pending", "high", tomorrow],
      ["Database optimization", "Add indexes and optimize slow queries", null, "pending", "medium", nextWeek],
    ] as const;

    for (const [title, desc, assignee, status, priority, due] of tasks) {
      await client.execute({
        sql: "INSERT INTO tasks (title, description, project_id, assignee_id, creator_id, status, priority, due_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        args: [title, desc, projectId, assignee ?? null, adminId, status, priority, due, now, now],
      });
    }

    console.log("  📋 Created demo project with 5 tasks");
  }
}

client.close();
console.log("\n🎉 Setup complete! Run `pnpm run dev` to start the application.");
console.log("   Login with: admin@taskflow.com / password123");
