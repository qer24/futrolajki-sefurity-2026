import { db } from "../../db.ts";
import { userRoles } from "../auth/types.ts";

const createUsersTable = (tableName: string) => `
    CREATE TABLE ${tableName} (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        foxcons_id TEXT UNIQUE,
        avatar_url TEXT,
        nickname TEXT NOT NULL COLLATE NOCASE,
        rank TEXT NOT NULL DEFAULT 'user'
            CHECK(rank IN ('user', 'info', 'porządkowa', 'dowódca', 'admin', 'kiosk')),
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        tag_nfc TEXT,
        password_hash TEXT
    );
`;

function initializeLoginNicknameIndex(): void {
    db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS users_login_nickname_unique
        ON users(nickname COLLATE NOCASE)
        WHERE password_hash IS NOT NULL
           OR (rank = 'admin' AND nickname = 'admin');
    `);
}

export function initializePeopleSchema(): void {
    const table = db
        .prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'",
        )
        .get();

    if (!table) {
        db.exec(createUsersTable("users"));
        initializeLoginNicknameIndex();
        return;
    }

    const columns = db
        .prepare("PRAGMA table_info(users)")
        .all()
        .map((column) => (column as { name: string }).name);
    const tableDefinition = db
        .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
        .get() as { sql: string } | undefined;
    const requiredColumns = [
        "foxcons_id",
        "avatar_url",
        "password_hash",
        "tag_nfc",
    ];

    if (
        requiredColumns.every((column) => columns.includes(column)) &&
        tableDefinition?.sql.includes("'kiosk'")
    ) {
        initializeLoginNicknameIndex();
        return;
    }

    const availableColumns = [
        "id",
        "tag_nfc",
        "nickname",
        "rank",
        "created_at",
        "foxcons_id",
        "avatar_url",
        "password_hash",
    ].filter((column) => columns.includes(column));
    const legacyUsers = db
        .prepare(
            `SELECT ${availableColumns.join(", ")} FROM users ORDER BY id`,
        )
        .all() as Array<Record<string, unknown>>;

    db.pragma("foreign_keys = OFF");
    try {
        const migrateUsers = db.transaction(() => {
            db.exec("DROP TABLE IF EXISTS users_migration");
            db.exec(createUsersTable("users_migration"));
            const insert = db.prepare(`
                INSERT INTO users_migration
                    (id, tag_nfc, nickname, rank, created_at,
                     foxcons_id, avatar_url, password_hash)
                VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), ?, ?, ?)
            `);

            for (const user of legacyUsers) {
                const legacyRank = user.rank;
                const rank =
                    legacyRank === "porzadkowa"
                        ? "porządkowa"
                        : legacyRank === "dowodca"
                          ? "dowódca"
                          : typeof legacyRank === "string" &&
                              userRoles.some((role) => role === legacyRank)
                            ? legacyRank
                            : "user";
                insert.run(
                    user.id,
                    user.tag_nfc ?? null,
                    user.nickname,
                    rank,
                    user.created_at ?? null,
                    user.foxcons_id ?? null,
                    user.avatar_url ?? null,
                    user.password_hash ?? null,
                );
            }

            db.exec("DROP TABLE users");
            db.exec("ALTER TABLE users_migration RENAME TO users");
        });

        migrateUsers();
        initializeLoginNicknameIndex();
    } finally {
        db.pragma("foreign_keys = ON");
    }
}
