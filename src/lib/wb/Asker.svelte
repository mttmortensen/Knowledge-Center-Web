<!--
	Draws the open ask() question. Mounted once in the root layout, like <Toaster/>.
	For a destructive question the safe answer is the default button, so Enter on
	the focused default never deletes anything by accident.
-->
<script lang="ts">
	import Dialog from './Dialog.svelte';
	import Button from './Button.svelte';
	import { asker } from './ask.svelte';

	const q = $derived(asker.current);
</script>

<Dialog
	open={!!q}
	title={q?.title ?? ''}
	escLabel={q?.cancel ?? 'Cancel'}
	onclose={() => asker.answer(false)}
	width="480px"
>
	<p class="body">{q?.body}</p>
	{#snippet actions()}
		{#if q?.danger}
			<Button variant="danger" onclick={() => asker.answer(true)}>{q.confirm}</Button>
			<Button variant="default" onclick={() => asker.answer(false)} autofocus>{q.cancel ?? 'Cancel'}</Button>
		{:else if q}
			<Button onclick={() => asker.answer(false)}>{q.cancel ?? 'Cancel'}</Button>
			<Button variant="default" onclick={() => asker.answer(true)} autofocus>{q.confirm}</Button>
		{/if}
	{/snippet}
</Dialog>

<style>
	.body {
		margin: 0;
		font-family: var(--font-read);
		font-size: var(--text-read);
		line-height: var(--leading-read);
		white-space: pre-line;
	}
</style>
