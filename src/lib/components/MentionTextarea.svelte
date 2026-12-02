<script lang="ts">
	import type { AppNode } from '$lib/state/types.js';
	import {
		findActiveAtQuery,
		formatMentionToken,
		type ActiveAtQuery
	} from '$lib/mentions/mention-utils.js';

	let {
		value = $bindable(''),
		nodes,
		excludeNodeId = '',
		placeholder = 'Write lore... type @ to link an entity',
		rows = 4,
		id = ''
	}: {
		value: string;
		nodes: ReadonlyArray<AppNode>;
		excludeNodeId?: string;
		placeholder?: string;
		rows?: number;
		id?: string;
	} = $props();

	let textareaEl = $state<HTMLTextAreaElement | null>(null);
	let activeQuery = $state<ActiveAtQuery | null>(null);
	let activeIndex = $state(0);

	const suggestions = $derived.by(() => {
		if (!activeQuery) return [];
		const q = activeQuery.query.trim().toLowerCase();
		return nodes
			.filter((node) => node.id !== excludeNodeId)
			.filter(
				(node) =>
					!q || node.name.toLowerCase().includes(q) || node.category.toLowerCase().includes(q)
			)
			.slice(0, 6);
	});

	function refreshQuery() {
		if (!textareaEl) return;
		const cursor = textareaEl.selectionStart ?? value.length;
		activeQuery = findActiveAtQuery(value, cursor);
		activeIndex = 0;
	}

	function insertMention(node: AppNode) {
		if (!activeQuery) return;
		const token = formatMentionToken(node.name, node.category);
		const before = value.slice(0, activeQuery.start);
		const after = value.slice(activeQuery.end);
		value = `${before}${token} ${after}`;
		const nextCursor = before.length + token.length + 1;
		activeQuery = null;
		activeIndex = 0;
		requestAnimationFrame(() => {
			if (textareaEl) {
				textareaEl.focus();
				textareaEl.setSelectionRange(nextCursor, nextCursor);
			}
		});
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!activeQuery || suggestions.length === 0) return;

		if (event.key === 'ArrowDown') {
			event.preventDefault();
			activeIndex = (activeIndex + 1) % suggestions.length;
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			activeIndex = (activeIndex - 1 + suggestions.length) % suggestions.length;
		} else if (event.key === 'Enter' || event.key === 'Tab') {
			event.preventDefault();
			const picked = suggestions[activeIndex];
			if (picked) insertMention(picked);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			activeQuery = null;
		}
	}
</script>

<div class="relative">
	<textarea
		{id}
		bind:this={textareaEl}
		bind:value
		{rows}
		{placeholder}
		oninput={refreshQuery}
		onclick={refreshQuery}
		onkeydown={handleKeydown}
		onblur={() => {
			setTimeout(() => {
				activeQuery = null;
			}, 140);
		}}
		class="w-full bg-white border border-stone-300 p-2.5 text-sm font-sans text-stone-900 placeholder-stone-400 focus:border-burnt-peach focus:outline-none resize-y"
	></textarea>

	{#if activeQuery && suggestions.length > 0}
		<div
			role="listbox"
			aria-label="Entity mention suggestions"
			class="absolute left-0 right-0 top-full mt-1 bg-stone-50 border border-stone-300 shadow-lg z-50 max-h-48 overflow-y-auto"
		>
			{#each suggestions as node, index (node.id)}
				<button
					type="button"
					role="option"
					aria-selected={index === activeIndex}
					onmousedown={(e) => {
						e.preventDefault();
						insertMention(node);
					}}
					class="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs font-sans transition-colors {index ===
					activeIndex
						? 'bg-burnt-peach text-linen'
						: 'text-stone-800 hover:bg-stone-200'}"
				>
					<span class="font-heading font-bold truncate">{node.name}</span>
					<span
						class="text-[10px] uppercase tracking-wider shrink-0 {index === activeIndex
							? 'text-linen/90'
							: 'text-stone-500'}"
					>
						{node.category}
					</span>
				</button>
			{/each}
		</div>
	{/if}
</div>
