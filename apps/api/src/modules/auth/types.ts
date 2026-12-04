export const userRoles = [
    "user",
    "info",
    "porządkowa",
    "dowódca",
    "admin",
    "kiosk",
] as const;

export type UserRole = (typeof userRoles)[number];

export interface AuthUser {
    id: number;
    foxcons_id: string | null;
    avatar_url: string | null;
    nickname: string;
    rank: UserRole;
    created_at: string;
    tag_nfc: string | null;
}

declare global {
    namespace Express {
        interface Locals {
            authUser?: AuthUser;
            sessionTokenHash?: string;
        }
    }
}

export {};
