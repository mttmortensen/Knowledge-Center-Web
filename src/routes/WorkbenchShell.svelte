<!--
	The Workbench layout's app frame (menu bar, desk, F-key bar; phone top bar and
	tab bar). +layout.svelte mounts it when the theme's layout is Workbench, and
	loads the Workbench stylesheet ($lib/styles/app.css) with it.
-->
<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { auth } from '$lib/stores/auth.svelte';
	import Nav from '$lib/components/Nav.svelte';
	import PhoneTop from '$lib/components/PhoneTop.svelte';
	import TabBar from '$lib/components/TabBar.svelte';
	import { Asker, Boot, Dissolve, FKeyFooter, Toaster } from '$lib/wb';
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

	// Right end of the F-key bar: whose data this is, and today's date.
	const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' });
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{timer.open ? `${timer.display}${timer.countInSeconds ? 's' : ''}${timer.paused ? ' (paused)' : ''} · KC` : 'KC'}</title>
</svelte:head>

<!-- The app frame: menu bar, the desk (each page lays its windows out on it),
     and the F-key bar pinned to the bottom. On a phone (≤ 640px) the menu bar
     and F-key bar hide and PhoneTop / TabBar take their places. -->
<div class="frame">
	{#if !isLoginPage && auth.isAuthenticated}
		<Nav />
		<PhoneTop />
	{/if}

	<main class="desk-area">
		{#if (isLoginPage && auth.checked) || auth.isAuthenticated}
			{@render children()}
		{/if}
		<Dissolve />
	</main>

	<FKeyFooter>
		{#snippet end()}{auth.isDemo ? 'demo data' : 'Knowledge Center'} · {today.replace(',', '')}{/snippet}
	</FKeyFooter>
	{#if !isLoginPage && auth.isAuthenticated}
		<TabBar />
	{/if}
</div>

<Toaster />
<Asker />
{#if auth.isAuthenticated && !isLoginPage}<Boot />{/if}

<style>
	.frame {
		min-height: 100vh;
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}
	.desk-area {
		position: relative; /* the page-change dissolve covers just this */
		isolation: isolate; /* …and stays under the sticky menu bar, whatever its z-index */
		flex: 1;
		min-width: 0;
	}
</style>
