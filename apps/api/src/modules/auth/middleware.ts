import { createHash } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { db } from "../../db.ts";
import type { AuthUser, UserRole } from "./types.ts";

const SESSION_COOKIE = "futrolajki_session";

function sessionTokenFromRequest(req: Request): string | null {
    const cookieHeader = req.headers.cookie;
    if (!cookieHeader) return null;

    for (const cookie of cookieHeader.split(";")) {
        const [name, ...valueParts] = cookie.trim().split("=");
        if (name === SESSION_COOKIE) {
            return valueParts.join("=") || null;
        }
    }
    return null;
}

export function hashSessionToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

export const requireAuthentication: RequestHandler = (req, res, next) => {
    const token = sessionTokenFromRequest(req);
    if (!token) {
        return res.status(401).json({ error: "Authentication required" });
    }

    const tokenHash = hashSessionToken(token);
    const user = db
        .prepare(
            `SELECT u.id, u.foxcons_id, u.avatar_url, u.nickname, u.rank,
                    u.created_at, u.tag_nfc
             FROM user_sessions s
             JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = ? AND s.expires_at > ?`,
        )
        .get(tokenHash, Date.now()) as AuthUser | undefined;

    if (!user) {
        return res.status(401).json({ error: "Authentication required" });
    }

    res.locals.authUser = user;
    res.locals.sessionTokenHash = tokenHash;
    next();
};

export function requireRoles(...roles: UserRole[]): RequestHandler {
    return (_req, res, next) => {
        if (!res.locals.authUser) {
            return res.status(401).json({ error: "Authentication required" });
        }
        if (!roles.includes(res.locals.authUser.rank)) {
            return res.status(403).json({ error: "Insufficient permissions" });
        }
        next();
    };
}

export function sessionCookie(token: string, maxAgeSeconds: number): string {
    const parts = [
        `${SESSION_COOKIE}=${token}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        `Max-Age=${maxAgeSeconds}`,
    ];
    if (process.env.COOKIE_DOMAIN) {
        parts.push(`Domain=${process.env.COOKIE_DOMAIN}`);
    }
    if (process.env.NODE_ENV === "production") parts.push("Secure");
    return parts.join("; ");
}

export function clearSessionCookie(): string {
    const parts = [
        `${SESSION_COOKIE}=`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        "Max-Age=0",
    ];
    if (process.env.COOKIE_DOMAIN) {
        parts.push(`Domain=${process.env.COOKIE_DOMAIN}`);
    }
    if (process.env.NODE_ENV === "production") parts.push("Secure");
    return parts.join("; ");
}
