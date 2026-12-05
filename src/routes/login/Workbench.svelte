<script lang="ts">
	import { goto } from '$app/navigation';
	import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
	import { loginDemo, passkeyError, signInWithPasskey } from '$lib/api/auth';
	import { auth } from '$lib/stores/auth.svelte';
	import { Button, Window } from '$lib/wb';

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

<!-- Sign-in: one small window centred on the desk. No menu bar until you're in. -->
<div class="login-wrap">
	<div class="login">
		<Window title="◆ KC · Sign in">
			{#snippet status()}Passkeys only · no passwords{/snippet}
			<div class="body">
				<h1>Knowledge Center</h1>
				<p>Sign in with your passkey: Face ID, Windows Hello or a fingerprint.</p>

				{#if !supported}
					<p class="problem">This browser doesn't support passkeys. Try a current Chrome, Edge or Safari.</p>
				{/if}
				{#if error}<p class="problem">{error}</p>{/if}

				<Button variant="default" class="wide" disabled={submitting || !supported} onclick={() => run(signInWithPasskey)}>
					{submitting ? 'Waiting for your device…' : 'Sign in with passkey'}
				</Button>
				<a href="/login/setup" class="small-link">First time on this device? Use a setup code</a>

				<div class="divider"><span>or</span></div>

				<Button class="wide" disabled={submitting} onclick={() => run(loginDemo)}>Continue in demo mode</Button>
			</div>
		</Window>
	</div>
</div>

<style>
	/* Fills the space between the top of the page and the F-key bar. */
	.login-wrap {
		min-height: calc(100dvh - 40px);
		display: grid;
		place-items: center;
		padding: 24px 16px;
	}
	.login {
		width: min(400px, 100%);
	}
	.body {
		padding: 20px 22px 22px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	h1 {
		margin: 0;
		font-size: var(--text-title);
	}
	p {
		margin: 0;
		font-size: 14px;
	}
	.problem::before {
		content: '! ';
		font-weight: 700;
	}
	.body :global(.wide) {
		width: 100%;
	}
	.small-link {
		align-self: center;
		font-size: 15px;
	}
	.divider {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 14px;
	}
	.divider::before,
	.divider::after {
		content: '';
		flex: 1;
		border-top: var(--line-dotted);
	}
</style>
