import { db } from "../../db.ts";

export function initializeInterventionsSchema(): void {
    db.exec(`
        CREATE TABLE IF NOT EXISTS intervention_notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            event_time TEXT NOT NULL,
            place TEXT NOT NULL,
            note_type TEXT NOT NULL CHECK(length(note_type) <= 100),
            description TEXT NOT NULL,
            actions_taken TEXT NOT NULL DEFAULT '',
            summoned_medical INTEGER NOT NULL DEFAULT 0 CHECK(summoned_medical IN (0, 1)),
            summoned_police INTEGER NOT NULL DEFAULT 0 CHECK(summoned_police IN (0, 1)),
            summoned_organization INTEGER NOT NULL DEFAULT 0 CHECK(summoned_organization IN (0, 1)),
            confidential INTEGER NOT NULL DEFAULT 0 CHECK(confidential IN (0, 1)),
            additional_notes TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS intervention_note_badges (
            note_id INTEGER NOT NULL REFERENCES intervention_notes(id) ON DELETE CASCADE,
            badge_id TEXT NOT NULL,
            PRIMARY KEY (note_id, badge_id)
        );

        CREATE INDEX IF NOT EXISTS intervention_note_badges_badge_id_idx
            ON intervention_note_badges(badge_id);
    `);
}
