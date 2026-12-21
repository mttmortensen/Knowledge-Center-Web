import {
	startAuthentication,
	startRegistration,
	type PublicKeyCredentialCreationOptionsJSON,
	type PublicKeyCredentialRequestOptionsJSON
} from '@simplewebauthn/browser';
import { api, ApiError } from './client';
import { auth } from '$lib/stores/auth.svelte';
import type { ConnectedApp, CreatedApiKey, Me, PasskeyCeremony, PasskeyDevice, SetupCode } from '$lib/types/api';

/** Asks the API who is signed in (the session is an HttpOnly cookie the app can't read). */
export async function checkSession(): Promise<void> {
	try {
		auth.setSession(await api.get<Me>('/auth/me'));
	} catch (err) {
		// 401 already cleared the session in the client; anything else (API down) also
		// leaves us signed out, and the login page says so if signing in fails too.
		if (!(err instanceof ApiError && err.status === 401)) auth.clearSession();
	}
}

/** Signs in with a passkey. The device shows its own prompt; there's no username. */
export async function signInWithPasskey(): Promise<void> {
	const { CeremonyId, Options } =
		await api.post<PasskeyCeremony<PublicKeyCredentialRequestOptionsJSON>>('/auth/login/options');
	const credential = await startAuthentication({ optionsJSON: Options });
	auth.setSession(await api.post<Me>('/auth/login', { CeremonyId, Credential: credential }));
}

/**
 * Creates a passkey on this device and signs in with it: with a setup code on a new
 * device, or with no code while signed in (adding a device from the Passkeys page).
 */
export async function registerPasskey(setupCode: string | null, deviceName: string | null): Promise<void> {
	const { CeremonyId, Options } = await api.post<PasskeyCeremony<PublicKeyCredentialCreationOptionsJSON>>(
		'/auth/register/options',
		{ SetupCode: setupCode }
	);
	const credential = await startRegistration({ optionsJSON: Options });
	auth.setSession(
		await api.post<Me>('/auth/register', { CeremonyId, DeviceName: deviceName, Credential: credential })
	);
}

export async function loginDemo(): Promise<void> {
	auth.setSession(await api.post<Me>('/auth/demo'));
}

export async function logout(): Promise<void> {
	try {
		await api.post('/auth/logout');
	} catch {
		// best-effort: the client-side session is cleared either way
	}
	auth.clearSession();
}

export const passkeysApi = {
	list: () => api.get<PasskeyDevice[]>('/auth/passkeys'),
	remove: (id: number) => api.delete<void>(`/auth/passkeys/${id}`),
	issueSetupCode: () => api.post<SetupCode>('/auth/setup-code')
};

/** Keys other apps use to sign in as you (Settings → Connected apps). */
export const connectedAppsApi = {
	list: () => api.get<ConnectedApp[]>('/auth/api-keys'),
	create: (name: string) => api.post<CreatedApiKey>('/auth/api-keys', { Name: name }),
	remove: (id: number) => api.delete<void>(`/auth/api-keys/${id}`)
};

/** A readable message for a failed passkey prompt (the browser's own errors are cryptic). */
export function passkeyError(err: unknown): string {
	if (err instanceof ApiError) return err.message;
	if (err instanceof Error) {
		if (err.name === 'NotAllowedError') return 'Cancelled, or the passkey prompt timed out.';
		if (err.name === 'InvalidStateError') return 'This device already has a passkey for you.';
		return err.message;
	}
	return 'Something went wrong. Please try again.';
}

/** A starting name for a new passkey, from the browser's user agent. */
export function guessDeviceName(): string {
	const ua = navigator.userAgent;
	if (/iPhone/.test(ua)) return 'iPhone';
	if (/iPad/.test(ua)) return 'iPad';
	if (/Android/.test(ua)) return 'Android phone';
	if (/Mac/.test(ua)) return 'Mac';
	if (/Windows/.test(ua)) return 'Windows PC';
	return '';
}
