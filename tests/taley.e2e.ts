import { expect, test } from '@playwright/test';

test.describe('Taley Studio end-to-end flow', () => {
	test('explores sample world, inspects codex, forges node, searches lexicon, mutates, and exports bible', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');

		await page.getByRole('button', { name: /Explore Sample World/i }).click();
		await expect(page.locator('[data-graph-node]').first()).toBeVisible();

		const nodeCount = await page.locator('[data-graph-node]').count();
		const edgeCount = await page.locator('[data-graph-edge]').count();
		expect(nodeCount).toBeGreaterThanOrEqual(14);
		expect(edgeCount).toBeGreaterThanOrEqual(14);

		await page.getByRole('button', { name: /Maren Solis/i }).click();
		await expect(page.getByRole('heading', { name: 'Maren Solis' })).toBeVisible();
		await expect(page.getByText('INTJ')).toBeVisible();

		await page.getByRole('button', { name: 'Forge Node' }).click();
		await expect(page.getByText('Forge New Entity')).toBeVisible();
		await page.fill('#forge-name', 'Coral Beacon');
		await page.fill('#forge-desc', 'Coastal signal tower overlooking l!Port Halcyon!l.');
		await page.getByRole('button', { name: 'Forge Entity' }).click();
		await expect(page.getByRole('heading', { name: 'Coral Beacon' })).toBeVisible();

		await page.getByRole('button', { name: 'Lexicon' }).click();
		await page.getByLabel('Search lexicon').fill('Astrolabe');
		await expect(page.getByText('Brine Astrolabe').first()).toBeVisible();

		await page.getByRole('button', { name: 'Chronicles' }).click();
		await page
			.getByPlaceholder(/Describe a world-shifting event/i)
			.fill('A sudden seismic tremor fractures Port Halcyon.');
		await page.getByRole('button', { name: 'Propose Mutation' }).click();
		await expect(page.getByText('World Changes')).toBeVisible();
		await page.getByRole('button', { name: 'Proceed' }).click();
		await expect(page.getByText('World Changes')).toBeHidden();

		await page.getByRole('button', { name: 'Export World Bible' }).click();
		const downloadPromise = page.waitForEvent('download');
		await page.getByText('Single-File Markdown (.md)').click();
		const download = await downloadPromise;
		expect(download.suggestedFilename()).toContain('World Bible.md');
	});

	test('navigates mobile workspace cleanly without horizontal overflow', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/');

		await page.getByRole('button', { name: /Explore Sample World/i }).click();
		await expect(page.locator('[data-graph-node]').first()).toBeVisible();

		const hasOverflow = await page.evaluate(
			() => document.documentElement.scrollWidth > document.documentElement.clientWidth
		);
		expect(hasOverflow).toBe(false);

		await page.getByRole('button', { name: 'Feed', exact: true }).click();
		await expect(page.getByPlaceholder(/Describe a world-shifting event/i)).toBeVisible();

		await page.getByRole('button', { name: 'Search', exact: true }).click();
		await expect(page.getByLabel('Search lexicon')).toBeVisible();

		await page.getByRole('button', { name: 'Graph', exact: true }).click();
		await expect(page.locator('[data-graph-node]').first()).toBeVisible();
	});
});
