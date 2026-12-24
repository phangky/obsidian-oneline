// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import { MarkdownRenderer } from 'obsidian';
import { buildSchemaMap } from './schema';
import { RecordIndex } from './record-index';
import { OneLineBlock } from './render';
import { installObsidianDom } from './test-utils/dom';
import { DEFAULT_SETTINGS } from './settings-model';
import type { OneLineIssue, OneLineSettings, TagProfile } from './types';

const profile: TagProfile = {
	id: 'p1',
	tag: 'food',
	header:
		'#food | 🍜Dish | 📍Place:center | 💰Price:right | ⭐Rating',
	trigger: 'food',
	snippet: '#food | 🍜',
};

const built = buildSchemaMap([profile]);
if (!built.schemas.size) {
	throw new Error('test schema did not build');
}

const sumProfile: TagProfile = {
	...profile,
	id: 'p-sum',
	header:
		'#food | 🍜Dish | 📍Place:center | 💰Price:right:sum | ⭐Rating',
};

const multiSumProfile: TagProfile = {
	...profile,
	id: 'p-multi-sum',
	header:
		'#food | 🍜Dish | 📍Place:center | 💰Price:right:sum | ⭐Rating:sum',
};

const firstSumProfile: TagProfile = {
	...profile,
	id: 'p-first-sum',
	header:
		'#food | 💰Price:right:sum | 🍜Dish | 📍Place:center | ⭐Rating',
};

const content = [
	'#food | 🍜Laksa | 📍Kuching | 💰RM8 | ⭐⭐⭐',
	'#food | 🍜Kolomee | 📍Kuching | 💰RM8 | ⭐⭐⭐',
	'#food | 🍜Chicken rice | 📍KL | 💰RM12 | ⭐⭐⭐⭐',
].join('\n');

function createHarness(options: {
	settings?: Partial<OneLineSettings>;
	issues?: OneLineIssue[];
	content?: string;
	status?: 'idle' | 'building' | 'ready';
	path?: string;
	readySelector?: string;
	profiles?: TagProfile[];
} = {}) {
	const path = options.path ?? 'notes/food.md';
	const schemaResult = options.profiles
		? buildSchemaMap(options.profiles)
		: built;
	const index = new RecordIndex();
	index.setSchemas(schemaResult);
	index.indexFile(path, options.content ?? content);

	const issues = options.issues ?? [];
	const status = options.status ?? 'ready';
	const listeners = new Set<() => void>();
	const settings: OneLineSettings = {
		...DEFAULT_SETTINGS,
		...options.settings,
	};
	const plugin = {
		app: {},
		settings,
		indexer: {
			getSchemas: () => schemaResult.schemas,
			getIndex: () => ({
				getRecords: (tag: string) => index.getRecords(tag),
				getIssuesForTag: () => issues,
			}),
			getStatus: () => status,
			onChange: (listener: () => void) => {
				listeners.add(listener);
				return () => listeners.delete(listener);
			},
		},
		openSource: vi.fn(async () => {}),
	};

	return { index, issues, listeners, settings, plugin };
}

async function renderBlock(
	source: string,
	options: Parameters<typeof createHarness>[0] = {},
) {
	const harness = createHarness(options);
	const container = document.createElement('div');
	document.body.appendChild(container);
	const block = new OneLineBlock(container, harness.plugin as never, source);
	block.onload();
	await vi.waitFor(() => {
		const ready = options.readySelector
			? container.querySelector(options.readySelector)
			: container.querySelector('.oneline-table') ??
				container.querySelector('.oneline-empty');
		if (!ready) {
			throw new Error('render is not ready');
		}
	});
	await new Promise((resolve) => setTimeout(resolve, 0));
	return { ...harness, container, block };
}

function cellText(
	container: HTMLElement,
	rowIndex: number,
	headerText: string,
): string | undefined {
	const headers = [...container.querySelectorAll('th')].map(
		(header) => header.textContent ?? '',
	);
	const columnIndex = headers.findIndex((header) => header.includes(headerText));
	if (columnIndex < 0) {
		return undefined;
	}
	return container.querySelectorAll('tbody tr')[rowIndex]?.children[columnIndex]
		?.textContent;
}

function setTableSearch(container: HTMLElement, value: string): void {
	const input = container.querySelector<HTMLInputElement>(
		'.oneline-table-search',
	);
	if (!input) {
		throw new Error('table search input not found');
	}
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
}

beforeEach(() => {
	installObsidianDom();
	document.body.empty();
	vi.spyOn(MarkdownRenderer, 'render').mockImplementation(
		async (_app, markdown, el) => {
			const bold = /^\*\*(.*)\*\*$/su.exec(markdown);
			if (bold) {
				const strong = document.createElement('strong');
				strong.textContent = bold[1] ?? '';
				(el as HTMLElement).replaceChildren(strong);
				return;
			}
			(el as HTMLElement).textContent = markdown;
		},
	);
});

describe('OneLineBlock rendering', () => {
	it('renders headers, sources, cells, and title', async () => {
		const { container, block } = await renderBlock('#food');
		const headers = [...container.querySelectorAll('th')].map(
			(header) => header.textContent,
		);
		expect(headers).toEqual([
			'🔗 Source',
			'🍜 Dish',
			'📍 Place',
			'💰 Price',
			'⭐ Rating',
		]);
		expect(container.querySelector('.oneline-title--chips')).not.toBeNull();
		const source = container.querySelector<HTMLAnchorElement>(
			'.oneline-source-link',
		);
		expect(source?.textContent).toBe('food');
		expect(source?.getAttribute('title')).toBe('notes/food.md');
		expect(source?.dataset.path).toBe('notes/food.md');
		expect(source?.dataset.line).toBe('1');
		const firstRowCells = [
			...container.querySelectorAll('tbody tr')[0]!.children,
		]
			.slice(1)
			.map((cell) => cell.textContent);
		expect(firstRowCells).toEqual(['🍜Laksa', '📍Kuching', '💰RM8', '⭐⭐⭐']);
		expect(container.querySelector('.oneline-table--continuous')).not.toBeNull();
		const headerCells = [...container.querySelectorAll('th')];
		expect(headerCells[2]?.classList.contains('oneline-align-center')).toBe(
			true,
		);
		expect(headerCells[3]?.classList.contains('oneline-align-right')).toBe(
			true,
		);
		const priceCell = container.querySelectorAll('tbody tr')[0]?.children[3];
		expect(priceCell?.classList.contains('oneline-align-right')).toBe(true);
		block.onunload();
	});

	it('shows the note title without an .md suffix and keeps the full path tooltip', async () => {
		const { container, block } = await renderBlock('#food', {
			path: 'Notes/Travel.MD',
		});
		const source = container.querySelector<HTMLAnchorElement>(
			'.oneline-source-link',
		);
		expect(source?.textContent).toBe('Travel');
		expect(source?.getAttribute('title')).toBe('Notes/Travel.MD');
		expect(source?.dataset.path).toBe('Notes/Travel.MD');
		block.onunload();
	});

	it('applies all source column styles', async () => {
		for (const style of ['truncate', 'wrap', 'full'] as const) {
			const { container, block } = await renderBlock('#food', {
				settings: { sourceStyle: style },
			});
			expect(
				container.querySelector(`.oneline-source-cell--${style}`),
			).not.toBeNull();
			block.onunload();
			document.body.empty();
		}
	});

	it('can hide the source column', async () => {
		const { container, block } = await renderBlock('#food', {
			settings: { sourceColumn: 'hidden' },
		});
		expect(container.querySelector('.oneline-source-cell')).toBeNull();
		expect(
			[...container.querySelectorAll('th')].some(
				(header) => header.textContent === '🔗 Source',
			),
		).toBe(false);
		expect(container.querySelectorAll('tbody tr')[0]?.children).toHaveLength(4);
		block.onunload();
	});

	it('hides selected columns and keeps hidden columns filterable', async () => {
		const { container, block } = await renderBlock(
			'#food price:RM8 hide-column:Price',
		);
		const headers = [...container.querySelectorAll('th')].map(
			(header) => header.textContent ?? '',
		);
		expect(headers).toHaveLength(4);
		expect(headers.some((header) => header.includes('Price'))).toBe(false);
		expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
		expect(container.querySelectorAll('tbody tr')[0]?.children).toHaveLength(4);
		block.onunload();
	});

	it('hides multiple columns with a comma list', async () => {
		const { container, block } = await renderBlock(
			'#food hide-column:Price,Place',
		);
		const headers = [...container.querySelectorAll('th')].map(
			(header) => header.textContent ?? '',
		);
		expect(headers).toHaveLength(3);
		expect(headers.some((header) => header.includes('Price'))).toBe(false);
		expect(headers.some((header) => header.includes('Place'))).toBe(false);
		block.onunload();
	});

	it('shows only the source column when every data column is hidden', async () => {
		const { container, block } = await renderBlock(
			'#food hide-column:Dish,Place,Price,Rating',
		);
		expect(container.querySelectorAll('th')).toHaveLength(1);
		expect(container.querySelector('th')?.textContent).toContain('Source');
		expect(container.querySelectorAll('tbody tr')[0]?.children).toHaveLength(1);
		block.onunload();
	});

	it('warns when every column is hidden and the source column is hidden', async () => {
		const { container, block } = await renderBlock(
			'#food hide-column:Dish,Place,Price,Rating',
			{
				settings: { sourceColumn: 'hidden' },
				readySelector: '.oneline-warning',
			},
		);
		expect(container.textContent).toContain(
			'No columns are visible. Adjust hide-column or show the Source column.',
		);
		expect(container.querySelector('.oneline-table')).toBeNull();
		block.onunload();
	});

	it('groups rows and uses dots for repeated group values', async () => {
		const { container, block } = await renderBlock('#food group-by:Place');
		expect(cellText(container, 0, 'Place')).toBe('📍Kuching');
		expect(cellText(container, 1, 'Place')).toBe('.');
		expect(cellText(container, 2, 'Place')).toBe('📍KL');
		block.onunload();
	});

	it('repeats the group value when a page starts mid-group', async () => {
		const { container, block } = await renderBlock(
			'#food group-by:Place per-page:1',
		);
		expect(cellText(container, 0, 'Place')).toBe('📍Kuching');
		const next = [
			...container.querySelectorAll<HTMLButtonElement>('button'),
		].find((button) => button.textContent === 'Next');
		next?.click();
		await vi.waitFor(() => {
			expect(container.textContent).toContain('Page 2 / 3');
			expect(cellText(container, 0, 'Place')).toBe('📍Kuching');
		});
		block.onunload();
	});

	it('uses custom empty and repeated group placeholders', async () => {
		const content = [
			'#food | 🍜A | | 💰RM8 | ⭐⭐⭐',
			'#food | 🍜B | | 💰RM8 | ⭐⭐⭐',
			'#food | 🍜C | 📍Kuching | 💰RM8 | ⭐⭐⭐',
		].join('\n');
		const { container, block } = await renderBlock('#food group-by:Place', {
			content,
			settings: { groupEmptyLabel: '💠', groupRepeatLabel: '〃' },
		});
		expect(cellText(container, 0, 'Place')).toBe('(💠)');
		expect(cellText(container, 1, 'Place')).toBe('〃');
		expect(cellText(container, 2, 'Place')).toBe('📍Kuching');
		block.onunload();
	});

	it('uses the localized default empty group label', async () => {
		const { container, block } = await renderBlock('#food group-by:Place', {
			content: [
				'#food | 🍜A | | 💰RM8 | ⭐⭐⭐',
				'#food | 🍜B | | 💰RM8 | ⭐⭐⭐',
			].join('\n'),
		});
		expect(cellText(container, 0, 'Place')).toBe('(No group)');
		expect(cellText(container, 1, 'Place')).toBe('.');
		block.onunload();
	});

	it('groups by source and auto-shows the source title', async () => {
		const { container, block } = await renderBlock('#food group-by:source', {
			settings: { sourceColumn: 'hidden', sourceLabel: 'icon' },
		});
		expect(cellText(container, 0, 'Source')).toBe('food');
		expect(cellText(container, 1, 'Source')).toBe('.');
		expect(cellText(container, 2, 'Source')).toBe('.');
		block.onunload();
	});

	it('keeps a hide-column group target visible', async () => {
		const { container, block } = await renderBlock(
			'#food group-by:Place hide-column:Place',
		);
		expect(cellText(container, 0, 'Place')).toBe('📍Kuching');
		expect(cellText(container, 1, 'Place')).toBe('.');
		block.onunload();
	});

	it('adds a sum row only on the last page', async () => {
		const sumContent = [
			'#food | 🍜A | 📍Kuching | 💰8 | ⭐⭐⭐',
			'#food | 🍜B | 📍Kuching | 💰8.5 | ⭐⭐⭐',
			'#food | 🍜C | 📍KL | 💰12 | ⭐⭐⭐',
		].join('\n');
		const { container, block } = await renderBlock('#food per-page:2', {
			content: sumContent,
			profiles: [sumProfile],
		});
		expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
		const next = [
			...container.querySelectorAll<HTMLButtonElement>('button'),
		].find((button) => button.textContent === 'Next');
		next?.click();
		await vi.waitFor(() => {
			expect(container.textContent).toContain('Page 2 / 2');
			expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
			expect(cellText(container, 1, 'Source')).toBe('Total');
			expect(cellText(container, 1, 'Price')).toBe('28.5');
		});
		block.onunload();
	});

	it('recalculates sums after table search and warns on non-numeric cells', async () => {
		const sumContent = [
			'#food | 🍜A | 📍Kuching | 💰RM8 | ⭐⭐⭐',
			'#food | 🍜B | 📍KL | 💰8 | ⭐⭐⭐',
		].join('\n');
		const { container, block } = await renderBlock('#food', {
			content: sumContent,
			profiles: [sumProfile],
		});
		expect(container.textContent).toContain(
			'RM8 is not numeric and was excluded from the Price total.',
		);
		expect(cellText(container, 2, 'Price')).toBe('8');

		setTableSearch(container, 'KL');
		await vi.waitFor(() => {
			expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
			expect(cellText(container, 1, 'Source')).toBe('Total');
			expect(cellText(container, 1, 'Price')).toBe('8');
		});
		block.onunload();
	});

	it('renders a bold total row when configured', async () => {
		const { container, block } = await renderBlock('#food', {
			content: [
				'#food | 🍜A | 📍Kuching | 💰8 | ⭐⭐⭐',
				'#food | 🍜B | 📍KL | 💰12 | ⭐⭐⭐',
			].join('\n'),
			profiles: [sumProfile],
			settings: { totalRowStyle: 'bold' },
		});
		const totalRow = container.querySelectorAll('tbody tr')[2];
		const strong = [...(totalRow?.querySelectorAll('strong') ?? [])].map(
			(element) => element.textContent,
		);
		expect(strong).toEqual(['Total', '20']);
		block.onunload();
	});

	it('shows Total inline when the first visible column is summed', async () => {
		const { container, block } = await renderBlock('#food', {
			content: [
				'#food | 💰8 | 🍜A | 📍Kuching | ⭐4',
				'#food | 💰12 | 🍜B | 📍KL | ⭐5',
			].join('\n'),
			profiles: [firstSumProfile],
			settings: { sourceColumn: 'hidden' },
		});
		expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
		expect(cellText(container, 2, 'Price')).toBe('Total: 20');
		expect(cellText(container, 2, 'Dish')).toBe('');
		block.onunload();
	});

	it('omits the sum row when the sum column is hidden', async () => {
		const { container, block } = await renderBlock(
			'#food hide-column:Price',
			{
				content: [
					'#food | 🍜A | 📍Kuching | 💰8 | ⭐⭐⭐',
					'#food | 🍜B | 📍KL | 💰12 | ⭐⭐⭐',
				].join('\n'),
				profiles: [sumProfile],
			},
		);
		expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
		expect(container.textContent).not.toContain('Total');
		block.onunload();
	});

	it('warns and ignores :sum on the group-by column while keeping other sums', async () => {
		const { container, block } = await renderBlock('#food group-by:Price', {
			content: [
				'#food | 🍜A | 📍Kuching | 💰RM8 | ⭐4',
				'#food | 🍜B | 📍Kuching | 💰RM8 | ⭐5',
				'#food | 🍜C | 📍KL | 💰RM12 | ⭐6',
			].join('\n'),
			profiles: [multiSumProfile],
		});
		expect(container.textContent).toContain(
			'Column "Price" cannot be used for both group-by and :sum; its :sum is ignored.',
		);
		expect(container.textContent).not.toContain('RM8 is not numeric');
		expect(cellText(container, 0, 'Price')).toBe('💰RM8');
		expect(cellText(container, 1, 'Price')).toBe('.');
		expect(cellText(container, 2, 'Price')).toBe('💰RM12');
		expect(container.querySelectorAll('tbody tr')).toHaveLength(4);
		expect(cellText(container, 3, 'Source')).toBe('Total');
		expect(cellText(container, 3, 'Price')).toBe('');
		expect(cellText(container, 3, 'Rating')).toBe('15');
		block.onunload();
	});

	it('supports a custom source header', async () => {
		const { container, block } = await renderBlock('#food', {
			settings: { sourceHeader: '来源' },
		});
		expect(container.querySelector('th')?.textContent).toBe('来源');
		block.onunload();
	});

	it('can place the source column last', async () => {
		const { container, block } = await renderBlock('#food', {
			settings: { sourceColumn: 'last' },
		});
		const headers = [...container.querySelectorAll('th')];
		expect(headers.at(-1)?.textContent).toBe('🔗 Source');
		const row = container.querySelector('tbody tr');
		expect(row?.lastElementChild?.querySelector('.oneline-source-link')).not.toBeNull();
		block.onunload();
	});

	it('can show only a link icon for the source', async () => {
		const { container, block } = await renderBlock('#food', {
			settings: { sourceLabel: 'icon' },
		});
		const link = container.querySelector<HTMLAnchorElement>(
			'.oneline-source-link',
		);
		expect(link?.textContent).toBe('🔗');
		expect(link?.getAttribute('title')).toBe('notes/food.md');
		expect(link?.getAttribute('aria-label')).toBe('food');
		block.onunload();
	});

	it('opens the source line on click', async () => {
		const { container, plugin, block } = await renderBlock('#food');
		const link =
			container.querySelector<HTMLAnchorElement>('.oneline-source-link');
		link?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		expect(plugin.openSource).toHaveBeenCalledWith('notes/food.md', 1);
		block.onunload();
	});

	it('hides repeated icons but keeps all-emoji cells', async () => {
		const { container, block } = await renderBlock('#food', {
			settings: { hideCellIcons: true },
		});
		const cells = [...container.querySelectorAll('tbody tr')[0]!.children]
			.slice(1)
			.map((cell) => cell.textContent);
		expect(cells).toEqual(['Laksa', 'Kuching', 'RM8', '⭐⭐⭐']);
		block.onunload();
	});

	it('renders warnings and respects the warning limit', async () => {
		const issues: OneLineIssue[] = Array.from({ length: 7 }, (_, index) => ({
			code: 'column-mismatch',
			message: {
				key: 'parse.columnMismatch',
				params: { expected: 4, actual: index },
			},
			severity: 'warning',
			sourcePath: 'notes/food.md',
			line: index + 1,
		}));
		const { container, block } = await renderBlock('#food', { issues });
		const items = container.querySelectorAll('.oneline-warning li');
		expect(items).toHaveLength(6);
		expect(items[5]?.textContent).toBe('...and 2 more.');
		block.onunload();
	});

	it('shows the empty, building, and unconfigured states', async () => {
		const noQuery = await renderBlock('');
		expect(noQuery.container.textContent).toContain(
			'Add a query such as #food.',
		);
		noQuery.block.onunload();

		document.body.empty();
		const unknown = await renderBlock('#missing');
		expect(unknown.container.textContent).toContain('is not configured');
		unknown.block.onunload();

		document.body.empty();
		const building = await renderBlock('#food', {
			content: '#food | a',
			status: 'building',
		});
		building.index.indexFile('notes/food.md', '');
		building.listeners.forEach((listener) => listener());
		await vi.waitFor(() => {
			expect(building.container.textContent).toContain('Building index...');
		});
		building.block.onunload();

		document.body.empty();
		const empty = await renderBlock('#food', { content: '#food | a' });
		empty.index.indexFile('notes/food.md', '');
		empty.listeners.forEach((listener) => listener());
		await vi.waitFor(() => {
			expect(empty.container.textContent).toContain('No matching records.');
		});
		empty.block.onunload();
	});

	it('paginates and keeps the current page when data changes', async () => {
		const { container, index, listeners, block } = await renderBlock(
			'#food per-page:1',
		);
		expect(container.textContent).toContain('Page 1 / 3');
		const next = [
			...container.querySelectorAll<HTMLButtonElement>('button'),
		].find((button) => button.textContent === 'Next');
		next?.click();
		await vi.waitFor(() => {
			expect(container.textContent).toContain('Page 2 / 3');
		});
		expect(
			container.querySelector<HTMLAnchorElement>('.oneline-source-link')
				?.dataset.line,
		).toBe('2');

		index.indexFile('notes/food.md', '#food | only | one | row | ⭐');
		listeners.forEach((listener) => listener());
		await vi.waitFor(() => {
			expect(container.querySelectorAll('.oneline-pagination')).toHaveLength(0);
			expect(
				container.querySelector<HTMLAnchorElement>('.oneline-source-link')
					?.dataset.line,
			).toBe('1');
		});
		block.onunload();
	});

	it('shows the query total and search result count above the table', async () => {
		const { container, block } = await renderBlock('#food');
		const count = container.querySelector('.oneline-table-count');
		expect(count?.textContent).toBe('3 rows');

		setTableSearch(container, 'Kuching');
		await vi.waitFor(() => {
			expect(count?.textContent).toBe('2 of 3 rows');
		});

		setTableSearch(container, 'does-not-exist');
		await vi.waitFor(() => {
			expect(count?.textContent).toBe('0 of 3 rows');
		});

		setTableSearch(container, '');
		await vi.waitFor(() => {
			expect(count?.textContent).toBe('3 rows');
		});
		block.onunload();
	});

	it('shows the active group-by next to the result count', async () => {
		const { container, block } = await renderBlock('#food group-by:Place');
		const count = container.querySelector('.oneline-table-count');
		expect(count?.textContent).toBe('3 rows · group-by:Place');

		setTableSearch(container, 'Kuching');
		await vi.waitFor(() => {
			expect(count?.textContent).toBe(
				'2 of 3 rows · group-by:Place',
			);
		});
		block.onunload();
	});

	it('shows source group-by in the result count', async () => {
		const { container, block } = await renderBlock('#food group-by:source');
		const count = container.querySelector('.oneline-table-count');
		expect(count?.textContent).toBe('3 rows · group-by:source');
		block.onunload();
	});

	it('uses singular English count labels for a single row', async () => {
		const { container, block } = await renderBlock('#food', {
			content: '#food | 🍜Laksa | 📍Kuching | 💰RM8 | ⭐⭐⭐',
		});
		const count = container.querySelector('.oneline-table-count');
		expect(count?.textContent).toBe('1 row');

		setTableSearch(container, 'Laksa');
		await vi.waitFor(() => {
			expect(count?.textContent).toBe('1 of 1 row');
		});

		setTableSearch(container, 'does-not-exist');
		await vi.waitFor(() => {
			expect(count?.textContent).toBe('0 of 1 row');
		});

		setTableSearch(container, '');
		await vi.waitFor(() => {
			expect(count?.textContent).toBe('1 row');
		});
		block.onunload();
	});

	it('keeps the query total when paginating', async () => {
		const { container, block } = await renderBlock('#food per-page:1');
		const count = container.querySelector('.oneline-table-count');
		expect(count?.textContent).toBe('3 rows');
		const next = [
			...container.querySelectorAll<HTMLButtonElement>('button'),
		].find((button) => button.textContent === 'Next');
		next?.click();
		await vi.waitFor(() => {
			expect(container.textContent).toContain('Page 2 / 3');
			expect(count?.textContent).toBe('3 rows');
		});
		block.onunload();
	});

	it('filters the current results and resets pagination', async () => {
		const { container, block } = await renderBlock('#food per-page:1');
		const next = [
			...container.querySelectorAll<HTMLButtonElement>('button'),
		].find((button) => button.textContent === 'Next');
		next?.click();
		await vi.waitFor(() => {
			expect(container.textContent).toContain('Page 2 / 3');
		});

		setTableSearch(container, 'Kuching');
		await vi.waitFor(() => {
			expect(container.textContent).toContain('Page 1 / 2');
			expect(container.querySelectorAll('tbody tr')).toHaveLength(1);
			expect(container.querySelector('tbody tr')?.textContent).toContain(
				'Kuching',
			);
		});
		block.onunload();
	});

	it('clears the table search with the clear button', async () => {
		const { container, block } = await renderBlock('#food');
		const input = container.querySelector<HTMLInputElement>(
			'.oneline-table-search',
		);
		const clear = container.querySelector<HTMLButtonElement>(
			'.oneline-table-search-clear',
		);
		if (!input || !clear) {
			throw new Error('table search controls not found');
		}
		expect(clear.hidden).toBe(true);

		setTableSearch(container, 'Kuching');
		await vi.waitFor(() => {
			expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
			expect(clear.hidden).toBe(false);
		});

		clear.click();
		await vi.waitFor(() => {
			expect(input.value).toBe('');
			expect(clear.hidden).toBe(true);
			expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
		});
		block.onunload();
	});

	it('shows a search empty state and restores the table when cleared', async () => {
		const { container, block } = await renderBlock('#food');
		setTableSearch(container, 'does-not-exist');
		await vi.waitFor(() => {
			expect(container.textContent).toContain(
				'No matching rows in this table.',
			);
			expect(container.querySelector('.oneline-table')).toBeNull();
			expect(container.querySelector('.oneline-table-search')).not.toBeNull();
		});

		setTableSearch(container, '');
		await vi.waitFor(() => {
			expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
		});
		block.onunload();
	});

	it('renders the selected title and header styles', async () => {
		const inline = await renderBlock('#food', {
			settings: { titleStyle: 'inline', headerStyle: 'plain' },
		});
		expect(
			inline.container.querySelector('.oneline-title--inline'),
		).not.toBeNull();
		expect(
			inline.container.querySelector('.oneline-table--plain'),
		).not.toBeNull();
		inline.block.onunload();

		document.body.empty();
		const off = await renderBlock('#food', { settings: { titleStyle: 'off' } });
		expect(off.container.querySelector('.oneline-title')).toBeNull();
		off.block.onunload();
	});

	it('unsubscribes and cleans up on unload', async () => {
		const { listeners, block } = await renderBlock('#food');
		expect(listeners.size).toBe(1);
		block.onunload();
		expect(listeners.size).toBe(0);
	});
});
