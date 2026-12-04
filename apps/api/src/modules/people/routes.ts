import { Router } from "express";
import { db } from "../../db.ts";
import { requireRoles } from "../auth/middleware.ts";
import { userRoles } from "../auth/types.ts";

export const peopleRoutes = Router();

peopleRoutes.use("/users", requireRoles("dowódca", "admin"));

peopleRoutes.get("/users", (_req, res) => {
    const users = db
        .prepare(
            `SELECT id, foxcons_id, avatar_url, nickname, rank, created_at, tag_nfc
             FROM users ORDER BY id DESC`,
        )
        .all();
    res.json(users);
});

peopleRoutes.post("/users", (req, res) => {
    const { foxcons_id, avatar_url, tag_nfc, nickname, rank } = req.body;

    if (
        typeof nickname !== "string" ||
        !nickname.trim() ||
        typeof rank !== "string" ||
        !userRoles.some((role) => role === rank)
    ) {
        return res
            .status(400)
            .json({ error: "A nickname and valid role are required" });
    }

    const duplicateNickname = db
        .prepare("SELECT id FROM users WHERE nickname = ?")
        .get(nickname.trim());
    if (duplicateNickname) {
        return res.status(409).json({ error: "Nickname is already in use" });
    }

    const info = db
        .prepare(
            `
        INSERT INTO users (foxcons_id, avatar_url, tag_nfc, nickname, rank)
        VALUES (?, ?, ?, ?, ?)
    `,
        )
        .run(
            typeof foxcons_id === "string" && foxcons_id.trim()
                ? foxcons_id.trim()
                : null,
            typeof avatar_url === "string" && avatar_url.trim()
                ? avatar_url.trim()
                : null,
            typeof tag_nfc === "string" && tag_nfc.trim()
                ? tag_nfc.trim()
                : null,
            nickname.trim(),
            rank,
        );

    const user = db
        .prepare(
            `SELECT id, foxcons_id, avatar_url, nickname, rank, created_at, tag_nfc
             FROM users WHERE id = ?`,
        )
        .get(info.lastInsertRowid);
    res.status(201).json(user);
});

peopleRoutes.put("/users/:id", (req, res) => {
    const { foxcons_id, avatar_url, tag_nfc, nickname, rank } = req.body;

    if (
        typeof nickname !== "string" ||
        !nickname.trim() ||
        typeof rank !== "string" ||
        !userRoles.some((role) => role === rank)
    ) {
        return res
            .status(400)
            .json({ error: "A nickname and valid role are required" });
    }

    const duplicateNickname = db
        .prepare("SELECT id FROM users WHERE nickname = ? AND id != ?")
        .get(nickname.trim(), req.params.id);
    if (duplicateNickname) {
        return res.status(409).json({ error: "Nickname is already in use" });
    }

    db.prepare(
        `
        UPDATE users
        SET foxcons_id = ?, avatar_url = ?, tag_nfc = ?, nickname = ?, rank = ?
        WHERE id = ?
    `,
    ).run(
        typeof foxcons_id === "string" && foxcons_id.trim()
            ? foxcons_id.trim()
            : null,
        typeof avatar_url === "string" && avatar_url.trim()
            ? avatar_url.trim()
            : null,
        typeof tag_nfc === "string" && tag_nfc.trim() ? tag_nfc.trim() : null,
        nickname.trim(),
        rank,
        req.params.id,
    );

    res.json({ ok: true });
});

peopleRoutes.delete("/users/:id", (req, res) => {
    db.prepare("DELETE FROM users WHERE id = ?").run(req.params.id);
    res.status(204).end();
});
