# Taley
<img width="1916" height="911" alt="image" src="https://github.com/user-attachments/assets/4c4fc0a3-9b7f-4202-9831-e39295809811" />

**Taley** is an editorial AI Worldbuilding Studio and Living Storyboard Graph built with **SvelteKit 2**, **Svelte 5 runes**, **UnoCSS**, **SurrealDB v3**, **OpenRouter**, and **@ui-sdk/svelte**.

Seed a narrative premise into an interconnected graph of Locations, Collectives, Events, Phenomena, Concepts, Artifacts, and psychologically grounded Characters, then evolve the world through reviewable ripple-effect mutations, inline codex editing with `@mention` autocomplete, full-text search, and World Bible export.

## Core Features

- **Genesis Synthesis & Instant Sample World:** Generate a multi-category world from a text premise via OpenRouter, or click **Explore Sample World** to open the built-in _Salt & Glass Archipelago_ immediately with zero external setup.
- **Interactive Storyboard Graph:** Pan, zoom, fit-to-view, filter by category, auto-arrange deterministic clusters, drag nodes with debounced position persistence, and inspect typed curved edges (`Positive`, `Negative`, `Hierarchical`, `Belonging`, `Neutral`) with `relational_context` labels.
- **Entity Codex & Inline Editor:** Inspect and edit Character identity, appearance, psychology (MBTI, Enneagram, Big 5 sliders, moral alignment), biography, attributes, and connections. Mention tokens (`x!Name!x`) render as clickable entity pills, and typing `@` inside descriptions or biographies opens keyboard-navigable autocomplete that syncs graph edges on save.
- **World Mutation Engine:** Propose narrative shifts from the Chronicle panel (`POST /api/universe/[id]/mutate`), toggle individual nested field diffs on or off in `DiffSidebar`, and commit accepted changes with Chronicle event logging (`POST /api/universe/[id]/mutate/commit`).
- **Atlas, Lexicon FTS Search & Command Palette:** Browse entities by category in Atlas, search biographies, descriptions, names, and attributes via SurrealDB FTS (`GET /api/universe/[id]/search`), or press `Ctrl+K` from anywhere.
- **World Bible Export:** Download a structured single-file Markdown World Bible (`.md`) or an Obsidian Vault archive (`.zip`) with categorized folders, YAML frontmatter, and automatic `[[WikiLinks]]`.

## Quickstart

### 1. Install Dependencies

```bash
bun install
```

### 2. Explore Immediately (Zero Setup)

Start the dev server directly without SurrealDB or an API key and click **Explore Sample World**:

```bash
bun run dev
```

### 3. Full Persistence & AI Generation (Optional)

Copy `.env.example` to `.env` and set either `GEMINI_API_KEY` (Google AI Studio) or `OPENROUTER_API_KEY`, plus your SurrealDB credentials:

```bash
cp .env.example .env
docker compose up -d
bun run db:bootstrap
bun run dev
```

`bun run db:bootstrap` initializes the SurrealDB namespace, database, tables, relation constraints (`surreal/init.surql`), and full-text search analyzer and indexes (`surreal/fts.surql`).

## Architecture Overview

- `src/lib/server/generation/`: Multi-stage tuple-line Markdown synthesis, universe-scoped deterministic IDs, mention extraction, and Big 5 / MBTI / Enneagram congruence sampling.
- `src/lib/server/db.ts`: Single-flight SurrealDB connection management, statement-level error verification, and scoped repository functions for universes, nodes, edges, FTS search, and atomic mutation commits.
- `src/lib/server/mutation.ts`: Structured ripple-effect mutation proposal engine with arbitrary nested field diffing and local preview fallback.
- `src/lib/export/world-bible.ts`: Single-file Markdown World Bible builder, Obsidian Vault converter, and ZIP archive packager.
- `src/lib/components/`: Editorial studio interface (`GraphCanvas`, `InspectionPanel`, `SidePanel`, `DiffSidebar`, `AtlasView`, `LexiconView`, `SettingsView`, and `@ui-sdk/svelte` dialogs).

## Verification Commands

```bash
bun run check
bun run lint
bun run test:unit -- --run
bun run build
bun run test:e2e
```
