import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import type { AuthUser } from '#lib/auth.js';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3001/api').replace(
	/\/$/
);
const PUBLIC_ROUTES = new Set(['/login', '/register']);
const RESTRICTED_ROUTES = ['/dashboard', '/logs', '/admin'];

export const handle: Handle = async ({ event, resolve }) => {
	if (event.route.id === null) return resolve(event);

	const response = await fetch(`${API_BASE_URL}/auth/me`, {
		headers: {
			cookie: event.request.headers.get('cookie') ?? ''
		}
	});
	event.locals.user = response.ok ? ((await response.json()) as AuthUser) : null;

	if (PUBLIC_ROUTES.has(event.url.pathname)) {
		if (event.locals.user) {
			throw redirect(303, event.locals.user.rank === 'user' ? '/pending-role' : '/duty');
		}
		return resolve(event);
	}

	if (!event.locals.user) {
		const returnTo = `${event.url.pathname}${event.url.search}`;
		throw redirect(303, `/login?redirect=${encodeURIComponent(returnTo)}`);
	}

	if (event.locals.user.rank === 'user' && event.url.pathname !== '/pending-role') {
		throw redirect(303, '/pending-role');
	}

	const restrictedRoute = RESTRICTED_ROUTES.some(
		(route) => event.url.pathname === route || event.url.pathname.startsWith(`${route}/`)
	);
	if (
		restrictedRoute &&
		event.locals.user.rank !== 'dowódca' &&
		event.locals.user.rank !== 'admin'
	) {
		throw redirect(303, '/duty');
	}

	return resolve(event);
};
