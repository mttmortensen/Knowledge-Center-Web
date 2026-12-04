<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { Editor } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import Image from '@tiptap/extension-image';
	import Link from '@tiptap/extension-link';
	import Placeholder from '@tiptap/extension-placeholder';
	import { Markdown, type MarkdownStorage } from 'tiptap-markdown';

	function markdownStorage(ed: Editor): MarkdownStorage {
		return (ed.storage as unknown as Record<string, unknown>).markdown as MarkdownStorage;
	}

	let {
		value = $bindable(''),
		placeholder = 'Write something…',
		editable = true,
		onImageUpload
	}: {
		value?: string;
		placeholder?: string;
		editable?: boolean;
		onImageUpload?: (file: File) => Promise<string>;
	} = $props();

	let element: HTMLDivElement;
	let editor = $state<Editor | undefined>(undefined);
	let mode = $state<'rich' | 'markdown'>('rich');
	let markdownDraft = $state(value);
	let fileInput: HTMLInputElement;
	let uploading = $state(false);

	onMount(() => {
		editor = new Editor({
			element,
			editable,
			extensions: [
				StarterKit.configure({ link: false }),
				Image,
				Link.configure({ openOnClick: false }),
				Placeholder.configure({ placeholder }),
				Markdown.configure({ html: false, transformPastedText: true })
			],
			content: value,
			onUpdate: ({ editor }) => {
				value = markdownStorage(editor).getMarkdown();
			},
			editorProps: {
				attributes: { class: 'tiptap-content' },
				handlePaste: (_view, event) => {
					const files = imageFiles(event.clipboardData?.files);
					if (files.length === 0 || !onImageUpload) return false;
					insertUploadedImages(files);
					return true;
				},
				handleDrop: (view, event, _slice, moved) => {
					if (moved) return false;
					const files = imageFiles(event.dataTransfer?.files);
					if (files.length === 0 || !onImageUpload) return false;
					const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
					insertUploadedImages(files, pos);
					return true;
				}
			}
		});
	});

	onDestroy(() => {
		editor?.destroy();
	});

	$effect(() => {
		editor?.setEditable(editable);
	});

	function toggleMode() {
		if (!editor) return;
		if (mode === 'rich') {
			markdownDraft = markdownStorage(editor).getMarkdown();
			mode = 'markdown';
		} else {
			editor.commands.setContent(markdownDraft);
			value = markdownDraft;
			mode = 'rich';
		}
	}

	function onMarkdownInput() {
		value = markdownDraft;
	}

	function imageFiles(files: FileList | undefined | null): File[] {
		return files ? [...files].filter((f) => f.type.startsWith('image/')) : [];
	}

	async function insertUploadedImages(files: File[], pos?: number) {
		if (!editor || !onImageUpload) return;
		if (pos !== undefined) editor.commands.setTextSelection(pos);
		uploading = true;
		try {
			for (const file of files) {
				const url = await onImageUpload(file);
				editor.chain().focus().setImage({ src: url }).run();
			}
		} catch (err) {
			alert(err instanceof Error ? err.message : 'Image upload failed.');
		} finally {
			uploading = false;
		}
	}

	function triggerImagePick() {
		fileInput?.click();
	}

	async function handleFileChosen(event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file || !editor) return;

		if (!onImageUpload) {
			const url = prompt('Image URL:');
			if (url) editor.chain().focus().setImage({ src: url }).run();
			return;
		}

		uploading = true;
		try {
			const url = await onImageUpload(file);
			editor.chain().focus().setImage({ src: url }).run();
		} catch (err) {
			alert(err instanceof Error ? err.message : 'Image upload failed.');
		} finally {
			uploading = false;
		}
	}
</script>

<div class="editor-shell" class:readonly={!editable}>
	{#if editable}
	<div class="toolbar" role="toolbar" aria-label="Formatting">
		{#if mode === 'rich' && editor}
			<button type="button" onclick={() => editor?.chain().focus().toggleBold().run()}>B</button>
			<button type="button" onclick={() => editor?.chain().focus().toggleItalic().run()}
				><em>i</em></button
			>
			<button type="button" onclick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
				>H2</button
			>
			<button type="button" onclick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
				>H3</button
			>
			<button type="button" onclick={() => editor?.chain().focus().toggleBulletList().run()}
				>List</button
			>
			<button type="button" onclick={() => editor?.chain().focus().toggleOrderedList().run()}
				>1. List</button
			>
			<button type="button" onclick={() => editor?.chain().focus().toggleCodeBlock().run()}
				>Code</button
			>
			<button type="button" onclick={() => editor?.chain().focus().toggleBlockquote().run()}
				>Quote</button
			>
			<button type="button" onclick={triggerImagePick} disabled={uploading}>
				{uploading ? 'Uploading…' : 'Image'}
			</button>
		{/if}
		<span style="flex: 1;"></span>
		<button type="button" onclick={toggleMode}>
			{mode === 'rich' ? 'Markdown' : 'Rich text'}
		</button>
	</div>
	{/if}

	<input
		bind:this={fileInput}
		type="file"
		accept="image/*"
		style="display: none;"
		onchange={handleFileChosen}
	/>

	<div class:hidden={mode !== 'rich'} bind:this={element}></div>

	{#if mode === 'markdown'}
		<textarea
			class="markdown-textarea"
			bind:value={markdownDraft}
			oninput={onMarkdownInput}
			rows="16"
		></textarea>
	{/if}
</div>

<style>
	/* Editing: a field (field colour, inset). Reading: just the text, in the
	   reading face, sitting on whatever surface holds it. */
	.editor-shell {
		border: var(--line);
		border-radius: calc(var(--radius-win) * 0.75);
		background: var(--field);
		box-shadow: var(--field-inset);
		overflow: hidden;
	}
	.editor-shell.readonly {
		border: 0;
		background: none;
		box-shadow: none;
	}
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		padding: 6px 8px;
		border-bottom: var(--line);
		background: var(--head);
	}
	.toolbar button {
		padding: 1px 10px;
		font-size: 15px;
		box-shadow: none;
	}
	.hidden {
		display: none;
	}
	.markdown-textarea {
		width: 100%;
		border: 0;
		border-radius: 0;
		background: var(--field);
		box-shadow: none;
		padding: 12px 14px;
		font-family: var(--font-code);
		font-size: 14px;
		line-height: 1.6;
		resize: vertical;
	}
	.markdown-textarea:focus {
		outline: none;
	}
	:global(.tiptap-content) {
		padding: 12px 14px;
		min-height: 300px;
		outline: none;
		font-family: var(--font-read);
		font-size: var(--text-read);
		line-height: var(--leading-read);
	}
	.readonly :global(.tiptap-content) {
		padding: 0;
		min-height: 0;
	}
	:global(.tiptap-content > :first-child) {
		margin-top: 0;
	}
	:global(.tiptap-content p.is-editor-empty:first-child::before) {
		content: attr(data-placeholder);
		color: var(--ash);
		float: left;
		height: 0;
		pointer-events: none;
	}
	:global(.tiptap-content img) {
		max-width: 100%;
		border: var(--line);
	}
	:global(.tiptap-content pre) {
		background: var(--note);
		border: var(--line-dotted);
		padding: 10px 12px;
		overflow-x: auto;
	}
	:global(.tiptap-content blockquote) {
		margin-left: 0;
		padding: 6px 12px;
		border: var(--line);
		border-left-width: 8px;
		background: var(--note);
	}
</style>
