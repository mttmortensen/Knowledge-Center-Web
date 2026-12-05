<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { auth } from '$lib/stores/auth.svelte';
	import { logout } from '$lib/api/auth';
	import { timer } from '$lib/stores/timer.svelte';
	import { theme } from '$lib/stores/theme.svelte';

	let menuOpen = $state(false);
	/** Which dropdown is open: the Library links, the New menu, the theme menu, or the gear menu. */
	let dropdown = $state<'library' | 'new' | 'theme' | 'account' | null>(null);

	const libraryLinks = [
		{ href: '/domains', label: 'Domains' },
		{ href: '/nodes', label: 'Knowledge Nodes' },
		{ href: '/logs', label: 'Logs' },
		{ href: '/learn', label: 'Learn' },
		{ href: '/actions', label: 'Actions' },
		{ href: '/tags', label: 'Tags' }
	];

	const inLibrary = $derived(
		libraryLinks.some((link) => page.url.pathname.startsWith(link.href))
	);

	function toggle(name: 'library' | 'new' | 'theme' | 'account') {
		dropdown = dropdown === name ? null : name;
	}

	// Clicking anywhere outside an open dropdown, or pressing Escape, closes it.
	function onWindowClick(event: MouseEvent) {
		if (!(event.target as Element).closest('.dropdown')) dropdown = null;
	}
	function onKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') dropdown = null;
	}

	// Switching to another theme swaps the whole layout: this nav goes away with it.
	function pickTheme(id: string) {
		closeMenu();
		theme.use(id);
	}

	async function handleLogout() {
		await logout();
		goto('/login');
	}

	function closeMenu() {
		menuOpen = false;
		dropdown = null;
	}

	$effect(() => {
		page.url.pathname;
		menuOpen = false;
		dropdown = null;
	});
</script>

<svelte:window onclick={onWindowClick} onkeydown={onKeydown} />

<nav>
	<div class="nav-inner">
		<div class="nav-bar">
			<a href="/dashboard" class="brand" onclick={closeMenu}>KC</a>
			<button
				type="button"
				class="menu-toggle"
				aria-label="Toggle menu"
				aria-expanded={menuOpen}
				onclick={() => (menuOpen = !menuOpen)}
			>
				<span class="menu-icon"></span>
			</button>
		</div>

		<div class="nav-collapse" class:open={menuOpen}>
			<div class="nav-links">
				<div class="dropdown">
					<button
						type="button"
						class="link-button"
						class:current={inLibrary}
						aria-expanded={dropdown === 'library'}
						onclick={() => toggle('library')}
					>
						Library <span class="caret" aria-hidden="true">▾</span>
					</button>
					{#if dropdown === 'library'}
						<div class="menu">
							{#each libraryLinks as link (link.href)}
								<a
									href={link.href}
									class:current={page.url.pathname.startsWith(link.href)}
									onclick={closeMenu}>{link.label}</a
								>
							{/each}
						</div>
					{/if}
				</div>
				<a href="/seasons" class:current={page.url.pathname.startsWith('/seasons')} onclick={closeMenu}
					>Seasons</a
				>
				<a href="/tracking" class:current={page.url.pathname.startsWith('/tracking')} onclick={closeMenu}
					>Tracking</a
				>
			</div>
			<div class="nav-actions">
				{#if auth.isDemo}
					<span class="tag-pill">demo mode</span>
				{/if}
				{#if timer.open}
					<a
						href="/tracking"
						class="timer-chip"
						class:paused={timer.paused}
						class:failed={!!timer.error}
						onclick={closeMenu}
						title="{timer.session?.NodeTitle}{timer.paused ? ' (paused)' : ''}"
					>
						{timer.error ? 'Timer needs you' : `${timer.display}${timer.countInSeconds ? 's' : ''}`}
					</a>
				{/if}
				<div class="dropdown">
					<button
						type="button"
						class="primary"
						aria-expanded={dropdown === 'new'}
						onclick={() => toggle('new')}
					>
						+ New <span class="caret" aria-hidden="true">▾</span>
					</button>
					{#if dropdown === 'new'}
						<div class="menu right">
							<a href="/logs/new" onclick={closeMenu}>Log</a>
							<a href="/actions/new" onclick={closeMenu}>Action</a>
							{#if !timer.open}
								<a href="/tracking?start" onclick={closeMenu}>Start a timer</a>
							{/if}
						</div>
					{/if}
				</div>
				<div class="dropdown">
					<button
						type="button"
						class="icon-button theme-button"
						aria-label="Theme: {theme.nameOf(theme.current)}"
						title="Theme: {theme.nameOf(theme.current)}"
						aria-expanded={dropdown === 'theme'}
						onclick={() => toggle('theme')}
					>
						<span class="glyph" aria-hidden="true">{theme.info.glyph}</span>
						<span class="mobile-label">Theme</span>
					</button>
					{#if dropdown === 'theme'}
						<div class="menu right">
							{#each theme.list as t (t.id)}
								<button type="button" class="menu-item" onclick={() => pickTheme(t.id)}>
									<span class="check" aria-hidden="true">{t.id === theme.current ? '✓' : ''}</span>
									{t.glyph}
									{t.label}{t.id === theme.defaultId ? ' (default)' : ''}
								</button>
							{/each}
							<a href="/settings#themes" onclick={closeMenu}>Theme settings…</a>
						</div>
					{/if}
				</div>
				<div class="dropdown">
					<button
						type="button"
						class="icon-button"
						aria-label="Settings menu"
						aria-expanded={dropdown === 'account'}
						onclick={() => toggle('account')}
					>
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<circle cx="12" cy="12" r="3" />
							<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
						</svg>
						<span class="mobile-label">Settings</span>
					</button>
					{#if dropdown === 'account'}
						<div class="menu right">
							<a href="/settings" onclick={closeMenu}>Settings</a>
							<button type="button" class="menu-item danger-text" onclick={handleLogout}>Log out</button>
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
</nav>

<style>
	nav {
		border-bottom: 1px solid var(--border);
		background: var(--bg-elevated);
	}
	.nav-inner {
		display: flex;
		align-items: center;
		padding: 0.85rem 1.5rem;
		gap: 1.25rem;
	}
	.nav-bar {
		display: flex;
		align-items: center;
		gap: 1rem;
		flex-shrink: 0;
	}
	.brand {
		font-weight: 700;
		color: var(--text);
		white-space: nowrap;
	}
	.menu-toggle {
		display: none;
		padding: 0.4rem 0.6rem;
		flex-shrink: 0;
	}
	.menu-icon,
	.menu-icon::before,
	.menu-icon::after {
		display: block;
		width: 18px;
		height: 2px;
		background: var(--text);
		position: relative;
	}
	.menu-icon::before,
	.menu-icon::after {
		content: '';
		position: absolute;
	}
	.menu-icon::before {
		top: -6px;
	}
	.menu-icon::after {
		top: 6px;
	}
	.nav-collapse {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		flex: 1;
		min-width: 0;
		gap: 0.75rem 1.25rem;
	}
	.nav-links {
		display: flex;
		flex-wrap: wrap;
		gap: 1.25rem;
	}
	.nav-actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.6rem;
	}
	nav a {
		color: var(--text-muted);
	}
	nav a:hover {
		color: var(--text);
		text-decoration: none;
	}
	nav a.current,
	.link-button.current {
		color: var(--text);
	}
	.link-button {
		background: none;
		border: none;
		padding: 0;
		color: var(--text-muted);
		font: inherit;
		cursor: pointer;
	}
	.link-button:hover {
		color: var(--text);
		background: none;
	}
	.caret {
		font-size: 0.75em;
	}
	.icon-button {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.4rem 0.5rem;
	}
	.dropdown {
		position: relative;
	}
	.theme-button .glyph {
		width: 18px;
		line-height: 18px;
		text-align: center;
	}
	.check {
		display: inline-block;
		width: 1.1em;
		color: var(--accent);
	}
	.mobile-label {
		display: none;
	}
	.menu {
		position: absolute;
		top: calc(100% + 0.4rem);
		left: 0;
		z-index: 50;
		min-width: 170px;
		display: flex;
		flex-direction: column;
		padding: 0.3rem;
		background: var(--bg-elevated);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
	}
	.menu.right {
		left: auto;
		right: 0;
	}
	.menu a,
	.menu .menu-item {
		padding: 0.45rem 0.65rem;
		border-radius: 6px;
		white-space: nowrap;
	}
	.menu a:hover,
	.menu .menu-item:hover {
		background: var(--bg-hover);
	}
	.menu .menu-item {
		background: none;
		border: none;
		text-align: left;
		font: inherit;
		cursor: pointer;
	}
	.danger-text {
		color: var(--danger);
	}
	nav a.timer-chip {
		color: var(--accent);
		border: 1px solid var(--accent);
		border-radius: 999px;
		padding: 0.25rem 0.7rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		text-align: center;
	}
	nav a.timer-chip.paused {
		color: var(--text-muted);
		border-color: var(--border);
	}
	nav a.timer-chip.failed {
		color: var(--danger);
		border-color: var(--danger);
	}

	@media (max-width: 860px) {
		.nav-inner {
			flex-direction: column;
			align-items: stretch;
			padding: 0.75rem 1rem;
			gap: 0;
		}
		.nav-bar {
			justify-content: space-between;
		}
		.menu-toggle {
			display: flex;
			align-items: center;
			justify-content: center;
		}
		.nav-collapse {
			display: none;
			flex-direction: column;
			align-items: stretch;
			padding: 0.25rem 0 0.25rem;
			gap: 1rem;
		}
		.nav-collapse.open {
			display: flex;
		}
		.nav-links {
			flex-direction: column;
			gap: 0;
		}
		.nav-actions {
			flex-direction: column;
			align-items: stretch;
		}
		.nav-actions a,
		.nav-actions button {
			width: 100%;
		}
		.nav-links > a,
		.nav-links .link-button {
			display: block;
			width: 100%;
			text-align: left;
			padding: 0.65rem 0.1rem;
			border-bottom: 1px solid var(--border);
		}
		.mobile-label {
			display: inline;
		}
		.icon-button {
			gap: 0.4rem;
		}
		/* In the phone menu the dropdowns open in place instead of floating. */
		.menu,
		.menu.right {
			position: static;
			box-shadow: none;
			border: none;
			padding: 0 0 0 0.75rem;
			background: none;
		}
		.nav-links .menu a {
			padding: 0.55rem 0.1rem;
			border-bottom: 1px solid var(--border);
			border-radius: 0;
		}
		.nav-actions .menu a,
		.nav-actions .menu .menu-item {
			text-align: left;
		}
	}
</style>
