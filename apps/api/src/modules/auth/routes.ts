import { randomBytes } from "node:crypto";
import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { db } from "../../db.ts";
import {
    clearSessionCookie,
    hashSessionToken,
    requireAuthentication,
    sessionCookie,
} from "./middleware.ts";
import {
    hashPassword,
    MAX_PASSWORD_LENGTH,
    MIN_PASSWORD_LENGTH,
    verifyPassword,
} from "./password.ts";
import type { AuthUser } from "./types.ts";

const SESSION_LIFETIME_SECONDS = 7 * 24 * 60 * 60;

const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 999,
    standardHeaders: true,
    legacyHeaders: false,
});

export const publicAuthRoutes = Router();
export const authenticatedAuthRoutes = Router();

interface StoredUser extends AuthUser {
    password_hash: string | null;
}

function publicUser(user: AuthUser): AuthUser {
    return {
        id: user.id,
        foxcons_id: user.foxcons_id,
        avatar_url: user.avatar_url,
        nickname: user.nickname,
        rank: user.rank,
        created_at: user.created_at,
        tag_nfc: user.tag_nfc,
    };
}

function issueSession(user: AuthUser, res: Response): void {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = Date.now() + SESSION_LIFETIME_SECONDS * 1000;
    db.prepare(
        "INSERT INTO user_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    ).run(hashSessionToken(token), user.id, expiresAt);
    res.setHeader("Set-Cookie", sessionCookie(token, SESSION_LIFETIME_SECONDS));
}

function isLoopbackRequest(req: Request): boolean {
    const address = req.socket.remoteAddress;
    return (
        address === "::1" ||
        address === "127.0.0.1" ||
        address === "::ffff:127.0.0.1"
    );
}

publicAuthRoutes.post("/register", authRateLimit, async (req, res) => {
    const body: unknown = req.body;
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
        return res.status(400).json({ error: "Nickname and password are required" });
    }

    const fields = body as Record<string, unknown>;
    const nickname =
        typeof fields.nickname === "string" ? fields.nickname.trim() : "";
    const password =
        typeof fields.password === "string" ? fields.password : "";

    if (!nickname || nickname.length > 50) {
        return res.status(400).json({ error: "Nickname must be 1 to 50 characters" });
    }
    if (
        password.length < MIN_PASSWORD_LENGTH ||
        password.length > MAX_PASSWORD_LENGTH
    ) {
        return res
            .status(400)
            .json({
                error: `Password must be ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters`,
            });
    }
    if (
        process.env.NODE_ENV === "production" &&
        nickname.toLowerCase() === "admin"
    ) {
        return res.status(409).json({ error: "This nickname is unavailable" });
    }
    const existingNickname = db
        .prepare("SELECT id FROM users WHERE nickname = ?")
        .get(nickname);
    if (existingNickname) {
        return res.status(409).json({ error: "This nickname is unavailable" });
    }

    const passwordHash = await hashPassword(password);
    const result = db
        .prepare(
            `INSERT INTO users (nickname, rank, password_hash)
             VALUES (?, 'user', ?)
             ON CONFLICT DO NOTHING`,
        )
        .run(nickname, passwordHash);
    if (result.changes === 0) {
        return res.status(409).json({ error: "This nickname is unavailable" });
    }

    const user = db
        .prepare(
            `SELECT id, foxcons_id, avatar_url, nickname, rank, created_at, tag_nfc
             FROM users WHERE id = ?`,
        )
        .get(result.lastInsertRowid) as AuthUser;
    issueSession(user, res);
    return res.status(201).json(publicUser(user));
});

publicAuthRoutes.post("/login", authRateLimit, async (req, res) => {
    const body: unknown = req.body;
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
        return res.status(401).json({ error: "Invalid nickname or password" });
    }

    const fields = body as Record<string, unknown>;
    const nickname =
        typeof fields.nickname === "string" ? fields.nickname.trim() : "";
    const password =
        typeof fields.password === "string" ? fields.password : "";
    if (!nickname) {
        return res.status(401).json({ error: "Invalid nickname or password" });
    }

    const user = db
        .prepare(
            `SELECT id, foxcons_id, avatar_url, nickname, rank, created_at,
                    tag_nfc, password_hash
             FROM users
             WHERE nickname = ?
               AND (
                    password_hash IS NOT NULL
                    OR (? = 1 AND rank = 'admin' AND nickname = 'admin')
               )
             ORDER BY password_hash IS NULL
             LIMIT 1`,
        )
        .get(nickname, Number(process.env.NODE_ENV === "development")) as
        | StoredUser
        | undefined;
    if (!user) {
        return res.status(401).json({ error: "Invalid nickname or password" });
    }

    const isDevelopmentAdmin =
        process.env.NODE_ENV === "development" &&
        user.nickname.toLowerCase() === "admin" &&
        user.rank === "admin" &&
        user.password_hash === null &&
        password === "" &&
        isLoopbackRequest(req);
    const validPassword =
        user.password_hash !== null &&
        password.length > 0 &&
        (await verifyPassword(password, user.password_hash));

    if (!isDevelopmentAdmin && !validPassword) {
        return res.status(401).json({ error: "Invalid nickname or password" });
    }

    issueSession(user, res);
    return res.json(publicUser(user));
});

authenticatedAuthRoutes.get("/me", requireAuthentication, (_req, res) => {
    if (!res.locals.authUser) {
        return res.status(401).json({ error: "Authentication required" });
    }
    return res.json(publicUser(res.locals.authUser));
});

authenticatedAuthRoutes.post(
    "/logout",
    requireAuthentication,
    (_req, res) => {
        if (res.locals.sessionTokenHash) {
            db.prepare("DELETE FROM user_sessions WHERE token_hash = ?").run(
                res.locals.sessionTokenHash,
            );
        }
        res.setHeader("Set-Cookie", clearSessionCookie());
        return res.status(204).end();
    },
);
