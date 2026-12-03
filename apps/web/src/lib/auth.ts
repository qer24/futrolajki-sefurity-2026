export const AUTH_ROLES = ['user', 'info', 'porządkowa', 'dowódca', 'admin', 'kiosk'] as const;

export type AuthRole = (typeof AUTH_ROLES)[number];

export interface AuthUser {
	id: number;
	foxcons_id: string | null;
	avatar_url: string | null;
	nickname: string;
	rank: AuthRole;
	created_at: string;
	tag_nfc: string | null;
}

export const PRIVILEGED_ROLES: AuthRole[] = ['dowódca', 'admin'];
