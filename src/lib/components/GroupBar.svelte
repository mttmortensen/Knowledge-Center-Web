<!--
	The header strip of a group in a grouped list (nodes by domain, actions by node,
	logs by node): ▾ to fold, the group's name (a link), its count on the right.
	Header colour between two solid rules, like the board's group bars.
-->
<script lang="ts">
	let {
		title,
		href,
		count,
		// No default: pages bind it to a map entry that starts out undefined (= open).
		collapsed = $bindable()
	}: { title: string; href?: string; count: number; collapsed?: boolean } = $props();
</script>

<div class="group-bar">
	<button
		type="button"
		class="fold"
		onclick={() => (collapsed = !collapsed)}
		aria-expanded={!collapsed}
		aria-label="{collapsed ? 'Unfold' : 'Fold'} {title}">{collapsed ? '▸' : '▾'}</button
	>
	<h2>{#if href}<a {href}>{title}</a>{:else}{title}{/if}</h2>
	<span class="count">{count}</span>
</div>

<style>
	.group-bar {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 14px;
		background: var(--head);
		border-top: var(--line);
		border-bottom: var(--line);
		font-family: var(--font-ui);
	}
	/* The first group sits right under the filter strip's own rule. */
	:global(.groups > :first-child > .group-bar) {
		border-top: 0;
	}
	h2 {
		margin: 0;
		font-size: 20px;
		font-weight: 700;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	h2 a {
		color: inherit;
		text-decoration: none;
	}
	h2 a:hover {
		text-decoration: underline;
		background: none;
		color: inherit;
	}
	.count {
		margin-left: auto;
	}
	.fold {
		width: 22px;
		height: 22px;
		padding: 0;
		border: 0;
		border-radius: 0;
		background: none;
		box-shadow: none;
		color: inherit;
		font-size: 16px;
		line-height: 1;
	}
	.fold:hover:not(:disabled) {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.fold:active:not(:disabled) {
		transform: none;
	}
</style>
