import { Router } from "express";
import { db } from "../../db.ts";

export const interventionRoutes = Router();

interface InterventionNote {
    id: number;
    event_time: string;
    place: string;
    note_type: string;
    description: string;
    actions_taken: string;
    summoned_medical: boolean;
    summoned_police: boolean;
    summoned_organization: boolean;
    confidential: boolean;
    additional_notes: string;
    badge_ids: string[];
}

type StoredInterventionNote = Omit<
    InterventionNote,
    | "badge_ids"
    | "summoned_medical"
    | "summoned_police"
    | "summoned_organization"
    | "confidential"
> & {
    summoned_medical: number;
    summoned_police: number;
    summoned_organization: number;
    confidential: number;
};

interface InterventionInput {
    event_time: string;
    place: string;
    note_type: string;
    description: string;
    actions_taken: string;
    summoned_medical: boolean;
    summoned_police: boolean;
    summoned_organization: boolean;
    confidential: boolean;
    additional_notes: string;
    badge_ids: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseInput(
    value: unknown,
): { ok: true; input: InterventionInput } | { ok: false; error: string } {
    if (!isRecord(value)) {
        return { ok: false, error: "A note object is required." };
    }

    const requiredTextFields = ["place", "note_type", "description"] as const;
    const requiredText = {} as Record<(typeof requiredTextFields)[number], string>;

    for (const field of requiredTextFields) {
        const fieldValue = value[field];
        if (typeof fieldValue !== "string" || !fieldValue.trim()) {
            return { ok: false, error: `${field} is required.` };
        }
        requiredText[field] = fieldValue.trim();
    }

    if (requiredText.place.length > 200) {
        return { ok: false, error: "place must be 200 characters or fewer." };
    }
    if (requiredText.note_type.length > 100) {
        return { ok: false, error: "note_type must be 100 characters or fewer." };
    }

    const eventTime = value.event_time;
    if (typeof eventTime !== "string" || !isLocalDateTime(eventTime)) {
        return { ok: false, error: "event_time must be a valid local date and time." };
    }

    const optionalTextFields = ["actions_taken", "additional_notes"] as const;
    const optionalText = { actions_taken: "", additional_notes: "" };
    for (const field of optionalTextFields) {
        const fieldValue = value[field];
        if (fieldValue === undefined) continue;
        if (typeof fieldValue !== "string") {
            return { ok: false, error: `${field} must be a string.` };
        }
        optionalText[field] = fieldValue.trim();
    }

    const badgeIdsValue = value.badge_ids === undefined ? [] : value.badge_ids;
    if (
        !Array.isArray(badgeIdsValue) ||
        !badgeIdsValue.every((badgeId) => typeof badgeId === "string")
    ) {
        return { ok: false, error: "badge_ids must be an array of strings." };
    }
    const badgeIds = [...new Set(badgeIdsValue.map((badgeId) => badgeId.trim()).filter(Boolean))];

    const booleanFields = [
        "summoned_medical",
        "summoned_police",
        "summoned_organization",
        "confidential",
    ] as const;
    const booleanValues: Record<(typeof booleanFields)[number], boolean> = {
        summoned_medical: false,
        summoned_police: false,
        summoned_organization: false,
        confidential: false,
    };
    for (const field of booleanFields) {
        const fieldValue = value[field];
        if (fieldValue === undefined) continue;
        if (typeof fieldValue !== "boolean") {
            return { ok: false, error: `${field} must be a boolean.` };
        }
        booleanValues[field] = fieldValue;
    }

    return {
        ok: true,
        input: {
            event_time: eventTime,
            ...requiredText,
            ...optionalText,
            ...booleanValues,
            badge_ids: badgeIds,
        },
    };
}

function isLocalDateTime(value: string): boolean {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!match) return false;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
    return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day &&
        date.getUTCHours() === hour &&
        date.getUTCMinutes() === minute
    );
}

function getNoteById(id: number): InterventionNote | undefined {
    const note = db
        .prepare("SELECT * FROM intervention_notes WHERE id = ?")
        .get(id) as StoredInterventionNote | undefined;
    if (!note) return undefined;

    const badges = db
        .prepare(
            "SELECT badge_id FROM intervention_note_badges WHERE note_id = ? ORDER BY badge_id",
        )
        .all(id) as Array<{ badge_id: string }>;
    return serializeNote(note, badges.map(({ badge_id }) => badge_id));
}

function getAllNotes(): InterventionNote[] {
    const notes = db
        .prepare("SELECT * FROM intervention_notes ORDER BY event_time DESC, id DESC")
        .all() as StoredInterventionNote[];
    const badges = db
        .prepare("SELECT note_id, badge_id FROM intervention_note_badges ORDER BY badge_id")
        .all() as Array<{ note_id: number; badge_id: string }>;
    const badgesByNote = new Map<number, string[]>();

    for (const { note_id, badge_id } of badges) {
        const noteBadges = badgesByNote.get(note_id) ?? [];
        noteBadges.push(badge_id);
        badgesByNote.set(note_id, noteBadges);
    }

    return notes.map((note) => serializeNote(note, badgesByNote.get(note.id) ?? []));
}

function serializeNote(note: StoredInterventionNote, badgeIds: string[]): InterventionNote {
    return {
        ...note,
        badge_ids: badgeIds,
        summoned_medical: Boolean(note.summoned_medical),
        summoned_police: Boolean(note.summoned_police),
        summoned_organization: Boolean(note.summoned_organization),
        confidential: Boolean(note.confidential),
    };
}

function saveBadges(noteId: number, badgeIds: string[]): void {
    const insertBadge = db.prepare(
        "INSERT INTO intervention_note_badges (note_id, badge_id) VALUES (?, ?)",
    );
    for (const badgeId of badgeIds) insertBadge.run(noteId, badgeId);
}

function values(input: InterventionInput) {
    return [
        input.event_time,
        input.place,
        input.note_type,
        input.description,
        input.actions_taken,
        Number(input.summoned_medical),
        Number(input.summoned_police),
        Number(input.summoned_organization),
        Number(input.confidential),
        input.additional_notes,
    ];
}

interventionRoutes.get("/interventions", (_req, res) => {
    res.json(getAllNotes());
});

interventionRoutes.post("/interventions", (req, res) => {
    const parsed = parseInput(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    const insert = db.prepare(`
        INSERT INTO intervention_notes (
            event_time, place, note_type, description, actions_taken,
            summoned_medical, summoned_police, summoned_organization,
            confidential, additional_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const createNote = db.transaction((input: InterventionInput) => {
        const info = insert.run(...values(input));
        const id = Number(info.lastInsertRowid);
        saveBadges(id, input.badge_ids);
        return id;
    });

    const note = getNoteById(createNote(parsed.input));
    if (!note) return res.status(500).json({ error: "Unable to load the created note." });
    return res.status(201).json(note);
});

interventionRoutes.put("/interventions/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ error: "A valid note ID is required." });
    }

    const parsed = parseInput(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    const updateNote = db.transaction((input: InterventionInput) => {
        const result = db
            .prepare(`
                UPDATE intervention_notes
                SET event_time = ?, place = ?, note_type = ?, description = ?,
                    actions_taken = ?, summoned_medical = ?, summoned_police = ?,
                    summoned_organization = ?, confidential = ?, additional_notes = ?
                WHERE id = ?
            `)
            .run(...values(input), id);
        if (result.changes === 0) return false;

        db.prepare("DELETE FROM intervention_note_badges WHERE note_id = ?").run(id);
        saveBadges(id, input.badge_ids);
        return true;
    });

    if (!updateNote(parsed.input)) return res.status(404).json({ error: "Note not found." });
    const note = getNoteById(id);
    if (!note) return res.status(404).json({ error: "Note not found." });
    return res.json(note);
});

interventionRoutes.delete("/interventions/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ error: "A valid note ID is required." });
    }

    const result = db.prepare("DELETE FROM intervention_notes WHERE id = ?").run(id);
    if (result.changes === 0) return res.status(404).json({ error: "Note not found." });
    return res.status(204).end();
});
