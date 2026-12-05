<script lang="ts">
	import { goto } from '$app/navigation';
	import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
	import { guessDeviceName, passkeyError, registerPasskey } from '$lib/api/auth';
	import { Button, Window } from '$lib/wb';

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

<!-- A new device: trade a one-time setup code for a passkey on this device. -->
<div class="login-wrap">
	<div class="login">
		<Window title="◆ KC · Set up this device">
			{#snippet status()}A code works once{/snippet}
			<form class="body" onsubmit={handleSubmit}>
				<p>
					Enter a setup code to create a passkey on this device. Get one from Settings on a signed-in device, or
					from the server.
				</p>

				{#if !supported}
					<p class="problem">This browser doesn't support passkeys. Try a current Chrome, Edge or Safari.</p>
				{/if}
				{#if error}<p class="problem">{error}</p>{/if}

				<div>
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
				<div>
					<label for="device">Name this device</label>
					<input id="device" type="text" bind:value={deviceName} placeholder="My iPhone" maxlength="100" />
				</div>

				<Button
					type="submit"
					variant="default"
					class="wide"
					disabled={submitting || !supported || code.replace(/[^A-Za-z0-9]/g, '').length < 8}
				>
					{submitting ? 'Waiting for your device…' : 'Create passkey'}
				</Button>
				<a href="/login" class="small-link">Already set up? Sign in</a>
			</form>
		</Window>
	</div>
</div>

<style>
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
	p {
		margin: 0;
		font-size: 14px;
	}
	.problem::before {
		content: '! ';
		font-weight: 700;
	}
	.code-input {
		letter-spacing: 0.15em;
		text-transform: uppercase;
	}
	.body :global(.wide) {
		width: 100%;
	}
	.small-link {
		align-self: center;
		font-size: 15px;
	}
</style>
