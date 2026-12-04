import { db } from "../../db.ts";
import {
    hashPassword,
    MAX_PASSWORD_LENGTH,
    MIN_PASSWORD_LENGTH,
    verifyPassword,
} from "./password.ts";

export async function initializeAuthSchema(): Promise<void> {
    db.exec(`
        CREATE TABLE IF NOT EXISTS user_sessions (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires_at INTEGER NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS user_sessions_expires_at
            ON user_sessions(expires_at);

        CREATE TABLE IF NOT EXISTS user_identities (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            provider TEXT NOT NULL,
            provider_subject TEXT NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(provider, provider_subject),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
    `);

    db.prepare("DELETE FROM user_sessions WHERE expires_at <= ?").run(
        Date.now(),
    );

    if (process.env.NODE_ENV === "development") {
        const admin = db
            .prepare(
                `SELECT id, password_hash FROM users
                 WHERE nickname = 'admin' AND rank = 'admin'
                 LIMIT 1`,
            )
            .get() as { id: number; password_hash: string | null } | undefined;

        if (!admin) {
            db.prepare(
                `INSERT INTO users (nickname, rank, password_hash)
                 VALUES ('admin', 'admin', NULL)
                 ON CONFLICT DO NOTHING`,
            ).run();
        } else if (admin.password_hash !== null) {
            db.transaction(() => {
                db.prepare(
                    "UPDATE users SET password_hash = NULL WHERE id = ?",
                ).run(admin.id);
                db.prepare("DELETE FROM user_sessions WHERE user_id = ?").run(
                    admin.id,
                );
            })();
        }
    }

    if (process.env.NODE_ENV === "production") {
        const adminPassword = process.env.ADMIN_PASSWORD;
        if (
            !adminPassword ||
            adminPassword.length < MIN_PASSWORD_LENGTH ||
            adminPassword.length > MAX_PASSWORD_LENGTH
        ) {
            throw new Error(
                `Production requires ADMIN_PASSWORD to be set to ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`,
            );
        }

        const admin = db
            .prepare(
                `SELECT id, password_hash FROM users
                 WHERE nickname = 'admin' AND rank = 'admin'
                 LIMIT 1`,
            )
            .get() as { id: number; password_hash: string | null } | undefined;

        if (!admin) {
            const passwordHash = await hashPassword(adminPassword);
            db.prepare(
                `INSERT INTO users (nickname, rank, password_hash)
                 VALUES ('admin', 'admin', ?)`,
            ).run(passwordHash);
        } else if (
            admin.password_hash === null ||
            !(await verifyPassword(adminPassword, admin.password_hash))
        ) {
            const passwordHash = await hashPassword(adminPassword);
            db.transaction(() => {
                db.prepare(
                    "UPDATE users SET password_hash = ? WHERE id = ?",
                ).run(passwordHash, admin.id);
                db.prepare("DELETE FROM user_sessions WHERE user_id = ?").run(
                    admin.id,
                );
            })();
        }
    }
}
