<script lang="ts">
	import { goto } from '$app/navigation';
	import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
	import { loginDemo, passkeyError, signInWithPasskey } from '$lib/api/auth';
	import { auth } from '$lib/stores/auth.svelte';

	let error = $state('');
	let submitting = $state(false);
	const supported = browserSupportsWebAuthn();

	// Already signed in (the session cookie is still good): skip the login screen.
	$effect(() => {
		if (auth.isAuthenticated) goto('/dashboard', { replaceState: true });
	});

	async function run(action: () => Promise<void>) {
		error = '';
		submitting = true;
		try {
			await action();
			goto('/dashboard', { replaceState: true });
		} catch (err) {
			error = passkeyError(err);
		} finally {
			submitting = false;
		}
	}
</script>

<div class="login-wrap">
	<div class="card login-card">
		<h1>KC</h1>
		<p class="muted">Sign in with your passkey: Face ID, Windows Hello or a fingerprint.</p>

		{#if !supported}
			<div class="error-banner">This browser doesn't support passkeys. Try a current Chrome, Edge or Safari.</div>
		{/if}
		{#if error}
			<div class="error-banner">{error}</div>
		{/if}

		<button
			type="button"
			class="primary"
			disabled={submitting || !supported}
			onclick={() => run(signInWithPasskey)}
			style="width: 100%;"
		>
			{submitting ? 'Waiting for your device…' : 'Sign in with passkey'}
		</button>

		<a href="/login/setup" class="setup-link">First time on this device? Use a setup code</a>

		<div class="divider"><span>or</span></div>

		<button type="button" onclick={() => run(loginDemo)} disabled={submitting} style="width: 100%;">
			Continue in demo mode
		</button>
	</div>
</div>

<style>
	.login-wrap {
		min-height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1rem;
	}
	.login-card {
		width: 100%;
		max-width: 360px;
	}
	.setup-link {
		display: block;
		margin-top: 0.9rem;
		text-align: center;
		font-size: 0.85rem;
		color: var(--text-muted);
	}
	.divider {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin: 1.1rem 0;
		color: var(--text-muted);
		font-size: 0.8rem;
	}
	.divider::before,
	.divider::after {
		content: '';
		flex: 1;
		height: 1px;
		background: var(--border);
	}
</style>
