import Database from "better-sqlite3";
import dotenv from "dotenv";

dotenv.config();

export const db = new Database(process.env.DB_PATH ?? "app.db");

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
