<script lang="ts">
	import {
		Dialog,
		DialogBackdrop,
		DialogClose,
		DialogContent,
		DialogDescription,
		DialogTitle
	} from '@ui-sdk/svelte/dialog';
	import { toast } from '@ui-sdk/svelte/toast';
	import { getUIState } from '$lib/state/ui.svelte.js';
	import {
		buildObsidianVaultFiles,
		buildWorldBibleMarkdown,
		createZipArchive,
		sanitizeFilename
	} from '$lib/export/world-bible.js';

	const ui = getUIState();

	function triggerDownload(blob: Blob, filename: string) {
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = filename;
		document.body.appendChild(link);
		link.click();
		link.remove();
		URL.revokeObjectURL(url);
	}

	function downloadMarkdown() {
		if (!ui.universe) return;
		const markdown = buildWorldBibleMarkdown(ui.universe, ui.nodes, ui.edges);
		const filename = `${sanitizeFilename(ui.universe.name)} - World Bible.md`;
		triggerDownload(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), filename);
		toast.success('Exported Markdown World Bible');
		ui.exportDialogOpen = false;
	}

	function downloadObsidianZip() {
		if (!ui.universe) return;
		const files = buildObsidianVaultFiles(ui.universe, ui.nodes, ui.edges);
		const archive = createZipArchive(files);
		const buffer = new ArrayBuffer(archive.byteLength);
		new Uint8Array(buffer).set(archive);
		const filename = `${sanitizeFilename(ui.universe.name)} - Obsidian Vault.zip`;
		triggerDownload(new Blob([buffer], { type: 'application/zip' }), filename);
		toast.success(`Exported Obsidian Vault (${Object.keys(files).length} notes)`);
		ui.exportDialogOpen = false;
	}
</script>

<Dialog bind:open={ui.exportDialogOpen}>
	<DialogBackdrop class="fixed inset-0 bg-stone-900/45 backdrop-blur-[2px] z-[80]" />
	<DialogContent
		class="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] max-w-md bg-linen border border-stone-300 shadow-2xl p-6 z-[90]"
	>
		<div class="flex items-start justify-between gap-4 border-b border-stone-300/70 pb-4">
			<div>
				<DialogTitle class="font-heading text-xl font-bold text-stone-900">
					Export World Bible
				</DialogTitle>
				<DialogDescription class="font-sans text-xs text-stone-600 mt-1">
					Download {ui.universe?.name ?? 'this universe'} ({ui.nodes.length} entities, {ui.edges
						.length} links).
				</DialogDescription>
			</div>
			<DialogClose
				aria-label="Close export dialog"
				class="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-200 transition-colors"
			>
				<span class="i-lucide-x text-base"></span>
			</DialogClose>
		</div>

		<div class="mt-5 space-y-3">
			<button
				type="button"
				onclick={downloadMarkdown}
				disabled={!ui.universe}
				class="w-full p-4 bg-white border border-stone-300 hover:border-burnt-peach text-left transition-colors flex items-start gap-3"
			>
				<span class="i-lucide-file-text text-burnt-peach text-xl shrink-0 mt-0.5"></span>
				<div>
					<span class="block font-heading font-bold text-sm text-stone-900">
						Single-File Markdown (.md)
					</span>
					<span class="block font-sans text-xs text-stone-600 mt-0.5">
						Structured overview, world constraints, character psychology tables, and relationship
						index.
					</span>
				</div>
			</button>

			<button
				type="button"
				onclick={downloadObsidianZip}
				disabled={!ui.universe}
				class="w-full p-4 bg-white border border-stone-300 hover:border-muted-teal text-left transition-colors flex items-start gap-3"
			>
				<span class="i-lucide-folder-archive text-muted-teal text-xl shrink-0 mt-0.5"></span>
				<div>
					<span class="block font-heading font-bold text-sm text-stone-900">
						Obsidian Vault (.zip)
					</span>
					<span class="block font-sans text-xs text-stone-600 mt-0.5">
						Categorized folders with YAML frontmatter and automatic [[WikiLinks]] across notes.
					</span>
				</div>
			</button>
		</div>
	</DialogContent>
</Dialog>
