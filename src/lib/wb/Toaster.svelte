<!--
	Renders the toast stack. Mounted once in the root layout; call toast.show()
	from anywhere. Each toast is a small window-like box with the menu shadow; alarm
	toasts (failures) get the alarm border. Click one to dismiss it early.
-->
<script lang="ts">
	import { toast } from './toast.svelte';
</script>

<div class="toaster" aria-live="polite">
	{#each toast.items as item (item.id)}
		<button type="button" class="toast" class:alarm={item.alarm} onclick={() => toast.dismiss(item.id)}>
			{item.message}
		</button>
	{/each}
</div>

<style>
	.toaster {
		position: fixed;
		top: 48px;
		right: 16px;
		z-index: 60;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 10px;
		pointer-events: none;
	}
	.toast {
		pointer-events: auto;
		border: var(--line);
		border-radius: var(--radius-win);
		background: var(--paper);
		box-shadow: var(--shadow-menu);
		padding: 6px 12px;
		font-family: var(--font-ui);
		font-size: 16px;
		font-weight: 400;
		animation: wb-slide-down var(--t-snap) steps(2) both;
	}
	.toast.alarm {
		border-color: var(--alarm);
		color: var(--alarm);
		box-shadow: var(--shadow-alarm);
	}
</style>
