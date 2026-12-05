<script lang="ts">
	import { goto } from '$app/navigation';
	import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
	import { guessDeviceName, passkeyError, registerPasskey } from '$lib/api/auth';

	let code = $state('');
	let deviceName = $state(guessDeviceName());
	let error = $state('');
	let submitting = $state(false);
	const supported = browserSupportsWebAuthn();

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		submitting = true;
		try {
			await registerPasskey(code, deviceName.trim() || null);
			goto('/dashboard', { replaceState: true });
		} catch (err) {
			error = passkeyError(err);
		} finally {
			submitting = false;
		}
	}
</script>

<div class="login-wrap">
	<form class="card login-card" onsubmit={handleSubmit}>
		<h1>KC</h1>
		<p class="muted">
			Enter a setup code to create a passkey on this device. Get one from the Passkeys page on a signed-in
			device, or from the server.
		</p>

		{#if !supported}
			<div class="error-banner">This browser doesn't support passkeys. Try a current Chrome, Edge or Safari.</div>
		{/if}
		{#if error}
			<div class="error-banner">{error}</div>
		{/if}

		<div class="field">
			<label for="code">Setup code</label>
			<input
				id="code"
				type="text"
				value={code}
				oninput={(e) => (code = e.currentTarget.value.toUpperCase())}
				placeholder="ABCD-EFGH"
				autocapitalize="characters"
				autocomplete="one-time-code"
				spellcheck="false"
				class="code-input"
				required
			/>
		</div>
		<div class="field">
			<label for="device">Name this device</label>
			<input id="device" type="text" bind:value={deviceName} placeholder="My iPhone" maxlength="100" />
		</div>

		<button
			type="submit"
			class="primary"
			disabled={submitting || !supported || code.replace(/[^A-Za-z0-9]/g, '').length < 8}
			style="width: 100%;"
		>
			{submitting ? 'Waiting for your device…' : 'Create passkey'}
		</button>

		<a href="/login" class="back-link">Already set up? Sign in</a>
	</form>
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
	.code-input {
		font-family: ui-monospace, monospace;
		letter-spacing: 0.15em;
		text-transform: uppercase;
	}
	.back-link {
		display: block;
		margin-top: 0.9rem;
		text-align: center;
		font-size: 0.85rem;
		color: var(--text-muted);
	}
</style>
