<script lang="ts">
	import '$lib/styles/app.css';
	import favicon from '$lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth } from '$lib/stores/auth.svelte';
	import Nav from '$lib/components/Nav.svelte';
	import { timer } from '$lib/stores/timer.svelte';

	let { children } = $props();

	const isLoginPage = $derived(page.url.pathname === '/login');

	$effect(() => {
		if (!isLoginPage && !auth.isAuthenticated) {
			goto('/login');
		}
	});

	// The open Tracking timer shows in the nav on every page, so load it on login.
	$effect(() => {
		if (auth.isAuthenticated) timer.ensure();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{timer.open ? `${timer.remaining}s${timer.paused ? ' (paused)' : ''} · KC` : 'KC'}</title>
</svelte:head>

{#if !isLoginPage && auth.isAuthenticated}
	<Nav />
{/if}

{#if isLoginPage || auth.isAuthenticated}
	{@render children()}
{/if}
