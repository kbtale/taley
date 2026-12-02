export interface LayoutNodeInput {
	id: string;
	category: string;
}

export interface NodePosition {
	x: number;
	y: number;
}

const CATEGORY_SECTORS: Record<string, { originX: number; originY: number; columns: number }> = {
	Character: { originX: 460, originY: 360, columns: 3 },
	Location: { originX: 80, originY: 80, columns: 2 },
	Collective: { originX: 980, originY: 80, columns: 2 },
	Event: { originX: 80, originY: 620, columns: 2 },
	Artifact: { originX: 980, originY: 620, columns: 2 },
	Concept: { originX: 460, originY: 80, columns: 2 },
	Phenomenon: { originX: 460, originY: 760, columns: 2 },
	Unknown: { originX: 1460, originY: 360, columns: 2 }
};

const HORIZONTAL_STEP = 280;
const VERTICAL_STEP = 190;

export function computeInitialLayout(
	nodes: ReadonlyArray<LayoutNodeInput>
): Map<string, NodePosition> {
	const positions = new Map<string, NodePosition>();
	const buckets = new Map<string, LayoutNodeInput[]>();

	for (const node of nodes) {
		const list = buckets.get(node.category) ?? [];
		list.push(node);
		buckets.set(node.category, list);
	}

	const sortedCategories = [...buckets.keys()].sort();
	for (const category of sortedCategories) {
		const group = buckets.get(category) ?? [];
		const sector = CATEGORY_SECTORS[category] ?? CATEGORY_SECTORS.Unknown;
		const sortedGroup = [...group].sort((a, b) => a.id.localeCompare(b.id));

		sortedGroup.forEach((node, index) => {
			const column = index % sector.columns;
			const row = Math.floor(index / sector.columns);
			positions.set(node.id, {
				x: sector.originX + column * HORIZONTAL_STEP,
				y: sector.originY + row * VERTICAL_STEP
			});
		});
	}

	return positions;
}
