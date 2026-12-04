<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { DemoForbiddenError } from '$lib/api/client';
	import { Button, Dialog } from '$lib/wb';

	// Reviews a node's promotion to a domain. The domain starts out named after
	// the node, and since a domain needs a knowledge node, the node itself stays
	// on under the new domain — renamed to the knowledge node name asked for
	// here — carrying its logs and actions with it.
	//
	// The page opens it with bind:this + .open(), so it owns its own open state.

	let {
		nodeId,
		nodeTitle,
		logCount,
		actionCount
	}: {
		nodeId: number;
		nodeTitle: string;
		logCount: number;
		actionCount: number;
	} = $props();

	let isOpen = $state(false);
	let knInput = $state<HTMLInputElement>();
	let domainName = $state('');
	let knName = $state('');
	let promoting = $state(false);
	let error = $state('');

	export async function open() {
		domainName = nodeTitle;
		knName = '';
		error = '';
		isOpen = true;
		await tick();
		knInput?.focus();
	}

	function close() {
		if (!promoting) isOpen = false;
	}

	async function promote(event: SubmitEvent) {
		event.preventDefault();
		if (!domainName.trim()) {
			error = 'Give the domain a name.';
			return;
		}
		if (!knName.trim()) {
			error = 'Name the knowledge node that will hold the logs and actions.';
			knInput?.focus();
			return;
		}
		promoting = true;
		error = '';
		try {
			const newDomain = await knowledgeNodesApi.promote(nodeId, {
				DomainName: domainName.trim(),
				KnowledgeNodeTitle: knName.trim()
			});
			isOpen = false;
			goto(`/domains/${newDomain.DomainId}`);
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to promote knowledge node.';
		} finally {
			promoting = false;
		}
	}
</script>

<Dialog open={isOpen} title="Promote to domain" onclose={close} width="540px">
	<form id="promote-node" class="form-stack" onsubmit={promote}>
		<p class="intro">
			A new domain is created from <b>{nodeTitle}</b>. Its {logCount}
			{logCount === 1 ? 'log entry' : 'log entries'} and {actionCount}
			{actionCount === 1 ? 'action' : 'actions'} move to a knowledge node inside it.
		</p>

		{#if error}<p class="problem">{error}</p>{/if}

		<div>
			<label for="promote-domain-name">Domain name</label>
			<input id="promote-domain-name" type="text" maxlength="100" required bind:value={domainName} />
		</div>

		<div>
			<label for="promote-kn-name">Knowledge node</label>
			<input
				id="promote-kn-name"
				type="text"
				maxlength="100"
				required
				placeholder="e.g. Fundamentals"
				bind:this={knInput}
				bind:value={knName}
			/>
			<p class="hint">The first knowledge node in the new domain. The logs and actions move here.</p>
		</div>
	</form>
	{#snippet actions()}
		<Button onclick={close} disabled={promoting}>Cancel</Button>
		<Button type="submit" form="promote-node" variant="default" disabled={promoting}>
			{promoting ? 'Promoting…' : 'Promote'}
		</Button>
	{/snippet}
</Dialog>

<style>
	.intro {
		margin: 0;
		font-family: var(--font-read);
		font-size: 14px;
		line-height: var(--leading-read);
	}
	.hint {
		margin-top: 6px;
	}
</style>
