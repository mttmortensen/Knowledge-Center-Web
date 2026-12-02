import type { Me } from '$lib/types/api';

/**
 * Who is signed in. The session itself is an HttpOnly cookie the API sets after a
 * passkey sign-in (or demo mode starts); the app can't read it, so it asks
 * GET /auth/me on load (see +layout.svelte) and keeps the answer here.
 */
class AuthState {
	user = $state<Me | null>(null);
	/** False until the first /auth/me answer, so pages don't flash the login screen. */
	checked = $state(false);
	/**
	 * Changes on every sign-in, so stores that cache per-session data (the season, the
	 * open timer) know to reload. Null when signed out.
	 */
	sessionKey = $state<string | null>(null);
	#signIns = 0;

	get isAuthenticated() {
		return this.user !== null;
	}

	get isDemo() {
		return this.user?.IsDemo ?? false;
	}

	setSession(user: Me) {
		this.user = user;
		this.checked = true;
		this.sessionKey = `${++this.#signIns}:${user.Username}`;
	}

	clearSession() {
		this.user = null;
		this.checked = true;
		this.sessionKey = null;
	}
}

export const auth = new AuthState();
