<!--
	The Classic layout's app frame: the original nav bar over each page.
	+layout.svelte mounts it when the theme's layout is Classic, and loads the
	Classic stylesheet ($lib/classic/app.css) with it.
-->
<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth } from '$lib/stores/auth.svelte';
	import Nav from '$lib/classic/components/Nav.svelte';
	import { timer } from '$lib/stores/timer.svelte';
	import { checkSession } from '$lib/api/auth';

	let { children } = $props();

	// /login and /login/setup (a setup code for a new device).
	const isLoginPage = $derived(page.url.pathname === '/login' || page.url.pathname.startsWith('/login/'));

	// The session is a cookie the app can't read, so ask the API once on load.
	checkSession();

	$effect(() => {
		if (auth.checked && !isLoginPage && !auth.isAuthenticated) {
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
	<title>{timer.open ? `${timer.display}${timer.countInSeconds ? 's' : ''}${timer.paused ? ' (paused)' : ''} · KC` : 'KC'}</title>
</svelte:head>

{#if !isLoginPage && auth.isAuthenticated}
	<Nav />
{/if}

{#if (isLoginPage && auth.checked) || auth.isAuthenticated}
	{@render children()}
{/if}
