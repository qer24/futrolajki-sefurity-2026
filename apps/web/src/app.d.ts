// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { AuthUser } from './lib/auth.js';

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			user: AuthUser | null;
		}
		interface PageData {
			title: string;
		}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
