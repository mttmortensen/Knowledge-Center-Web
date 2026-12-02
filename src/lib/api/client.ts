import { auth } from '$lib/stores/auth.svelte';
import { API_BASE_URL } from './config';
import type { ApiErrorBody } from '$lib/types/api';

export class ApiError extends Error {
	status: number;
	/** The parsed JSON error body, when there was one (e.g. a Seasons overload warning). */
	body: unknown;
	constructor(status: number, message: string, body?: unknown) {
		super(message);
		this.status = status;
		this.body = body;
	}
}

export class DemoForbiddenError extends ApiError {
	constructor(message = 'This action is disabled in demo mode.') {
		super(403, message);
	}
}

/**
 * fetch() against the API with the session: the cookie rides along (credentials),
 * and X-KC is the header the API's CSRF guard wants on every write. Use this for
 * calls the JSON client below can't make (uploads, file downloads).
 */
export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
	return fetch(`${API_BASE_URL}${path}`, {
		...init,
		credentials: 'include',
		headers: { 'X-KC': '1', ...(init.headers as Record<string, string>) }
	});
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
	const response = await apiFetch(path, {
		...init,
		headers: { 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) }
	});

	if (response.status === 401) {
		auth.clearSession();
		let message = 'Session expired. Please sign in again.';
		try {
			const body: ApiErrorBody = await response.json();
			if (body?.message) message = body.message;
		} catch {
			// no JSON body
		}
		throw new ApiError(401, message);
	}

	if (response.status === 403) {
		throw new DemoForbiddenError();
	}

	if (!response.ok) {
		let message = `Request failed (${response.status})`;
		let body: ApiErrorBody | undefined;
		try {
			body = await response.json();
			if (body?.message) message = body.message;
		} catch {
			// body wasn't JSON — keep the generic message
		}
		throw new ApiError(response.status, message, body);
	}

	if (response.status === 204) {
		return undefined as T;
	}

	return (await response.json()) as T;
}

export const api = {
	get: <T>(path: string) => request<T>(path, { method: 'GET' }),
	post: <T>(path: string, body?: unknown) =>
		request<T>(path, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined }),
	put: <T>(path: string, body?: unknown) =>
		request<T>(path, { method: 'PUT', body: body !== undefined ? JSON.stringify(body) : undefined }),
	delete: <T>(path: string, body?: unknown) =>
		request<T>(path, { method: 'DELETE', body: body !== undefined ? JSON.stringify(body) : undefined })
};
