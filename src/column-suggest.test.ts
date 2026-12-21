// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import { ColumnSuggest, findColumnQuery } from './column-suggest';
import { buildSchemaMap } from './schema';
import { installObsidianDom } from './test-utils/dom';
import type { TagProfile } from './types';

const profile: TagProfile = {
	id: 'p1',
	tag: '美食',
	header: '#美食 | 🍜菜名 | 📍地点 | 🌆城市 | 💰价格 | 👤人物 | ⭐评分',
	trigger: 'food',
	snippet: '#美食 | 🍜',
};

const built = buildSchemaMap([profile]);
if (!built.schemas.size) {
	throw new Error('test schema did not build');
}
const schemas = built.schemas;

function doc(lines: string[]): string {
	return lines.join('\n');
}

function editorFor(lines: string[]) {
	const transaction = vi.fn();
	return {
		transaction,
		editor: {
			getValue: () => doc(lines),
			getLine: (line: number) => lines[line] ?? '',
			transaction,
		},
	};
}

function queryAt(
	lines: string[],
	cursorLine = 1,
	cursorCh = (lines[cursorLine] ?? '').length,
) {
	return findColumnQuery(doc(lines), cursorLine, cursorCh, schemas);
}

beforeEach(() => {
	installObsidianDom();
	document.body.empty();
});

describe('findColumnQuery', () => {
	it('finds a column prefix inside an oneline block', () => {
		const found = queryAt(['```oneline', '#美食 @', '```']);
		expect(found).toMatchObject({
			line: 1,
			start: 4,
			query: '',
			negated: false,
			tag: '美食',
		});
		expect(found?.schema.columns).toHaveLength(6);
	});

	it('supports a partial column query and negation', () => {
		expect(queryAt(['```oneline', '#美食 @菜', '```'])).toMatchObject({
			start: 4,
			query: '菜',
			negated: false,
		});
		expect(queryAt(['```oneline', '#美食 -@', '```'])).toMatchObject({
			start: 4,
			query: '',
			negated: true,
		});
		expect(queryAt(['```oneline', '#美食 -@菜', '```'])).toMatchObject({
			query: '菜',
			negated: true,
		});
	});

	it('works after existing conditions', () => {
		const found = queryAt(['```oneline', '#美食 城市:古晋 @', '```']);
		expect(found?.start).toBe(10);
		expect(found?.query).toBe('');
	});

	it('uses the first non-empty line for the tag', () => {
		expect(queryAt(['#美食 @'])).toBeNull();
		expect(queryAt(['```markdown', '#美食 @', '```'])).toBeNull();
		expect(queryAt(['```oneline', '#美食 @', '```'], 0)).toBeNull();
		expect(queryAt(['```oneline', '#美食 @', '```'], 2)).toBeNull();
		expect(
			queryAt(['```oneline', '#美食', '', '#美食 @', '```'], 3),
		).toBeNull();

		const later = queryAt(
			['```oneline', '#美食', '城市:古晋', '@菜', '```'],
			3,
		);
		expect(later).toMatchObject({
			start: 0,
			query: '菜',
			negated: false,
			tag: '美食',
		});
	});

	it('ignores @ in quotes, inline code, or the middle of a word', () => {
		expect(queryAt(['```oneline', '#美食 "@"', '```'])).toBeNull();
		expect(queryAt(['```oneline', '#美食 `@`', '```'])).toBeNull();
		expect(queryAt(['```oneline', '#美食 foo@bar', '```'])).toBeNull();
		expect(queryAt(['```oneline', '@ #美食', '```'])).toBeNull();
	});

	it('requires a configured tag', () => {
		expect(queryAt(['```oneline', '#other @', '```'])).toBeNull();
	});

	it('finds the oneline block containing the cursor', () => {
		const lines = [
			'```oneline',
			'#美食 @',
			'```',
			'text',
			'```oneline',
			'#美食 @菜',
			'```',
		];
		expect(queryAt(lines, 5)).toMatchObject({ query: '菜' });
	});

	it('detects hide-column suggestion mode after a colon', () => {
		expect(
			queryAt(['```oneline', '#美食 hide-column: @', '```']),
		).toMatchObject({
			mode: 'hide',
			start: 16,
			query: '',
			negated: false,
		});
		expect(
			queryAt(['```oneline', '#美食 hide-column:@', '```']),
		).toMatchObject({
			mode: 'hide',
			start: 16,
			query: '',
			negated: false,
		});
		expect(
			queryAt(['```oneline', '#美食 hide-column: @城', '```']),
		).toMatchObject({
			mode: 'hide',
			start: 16,
			query: '城',
			negated: false,
		});
	});

	it('detects hide-column suggestion mode after a comma', () => {
		expect(
			queryAt(['```oneline', '#美食 hide-column:价格, @', '```']),
		).toMatchObject({
			mode: 'hide',
			start: 19,
			query: '',
			negated: false,
		});
		expect(
			queryAt(['```oneline', '#美食 hide-column:价格,@', '```']),
		).toMatchObject({
			mode: 'hide',
			start: 19,
			query: '',
			negated: false,
		});
	});

	it('does not offer negated suggestions inside hide-column', () => {
		expect(
			queryAt(['```oneline', '#美食 hide-column: -@', '```']),
		).toBeNull();
	});

	it('detects group-by suggestion mode', () => {
		expect(
			queryAt(['```oneline', '#美食 group-by: @', '```']),
		).toMatchObject({
			mode: 'group',
			start: 13,
			query: '',
			negated: false,
		});
		expect(
			queryAt(['```oneline', '#美食 group-by:@', '```']),
		).toMatchObject({
			mode: 'group',
			start: 13,
			query: '',
			negated: false,
		});
		expect(
			queryAt(['```oneline', '#美食 group-by: @菜', '```']),
		).toMatchObject({
			mode: 'group',
			start: 13,
			query: '菜',
			negated: false,
		});
	});

	it('does not offer negated suggestions inside group-by', () => {
		expect(
			queryAt(['```oneline', '#美食 group-by: -@', '```']),
		).toBeNull();
	});
});

describe('ColumnSuggest', () => {
	function suggestOf() {
		const plugin = {
			indexer: { getSchemas: () => schemas },
		};
		return new ColumnSuggest({} as never, plugin as never);
	}

	it('triggers and filters suggestions', () => {
		const suggest = suggestOf();
		const { editor } = editorFor(['```oneline', '#美食 @菜', '```']);
		const info = suggest.onTrigger(
			{ line: 1, ch: 6 },
			editor as never,
			{} as never,
		);
		expect(info).toEqual({
			start: { line: 1, ch: 4 },
			end: { line: 1, ch: 6 },
			query: '菜',
		});

		const suggestions = suggest.getSuggestions({
			query: '菜',
			editor,
			start: info?.start,
			end: info?.end,
		} as never);
		expect(suggestions).toHaveLength(1);
		expect(suggestions[0]).toMatchObject({
			column: { name: '菜名' },
			negated: false,
		});
	});

	it('does not trigger without a file', () => {
		const suggest = suggestOf();
		const { editor } = editorFor(['```oneline', '#美食 @', '```']);
		expect(
			suggest.onTrigger({ line: 1, ch: 5 }, editor as never, null),
		).toBeNull();
	});

	it('renders a column suggestion', () => {
		const suggest = suggestOf();
		const { editor } = editorFor(['```oneline', '#美食 @', '```']);
		suggest.onTrigger({ line: 1, ch: 5 }, editor as never, {} as never);
		const [suggestion] = suggest.getSuggestions({
			query: '',
			editor,
			start: { line: 1, ch: 4 },
			end: { line: 1, ch: 5 },
		} as never);
		const el = document.createElement('div');
		suggest.renderSuggestion(suggestion!, el);
		expect(el.querySelector('.oneline-suggest-label')?.textContent).toBe(
			'🍜 菜名',
		);
		expect(el.querySelector('.oneline-suggest-tag')).toBeNull();
		expect(el.querySelector('.oneline-suggest-preview')).toBeNull();
		expect(el.querySelector('.oneline-suggest-hint')).toBeNull();
	});

	it('inserts a column and cursor position', () => {
		const suggest = suggestOf();
		const { editor, transaction } = editorFor(['```oneline', '#美食 @', '```']);
		suggest.onTrigger({ line: 1, ch: 5 }, editor as never, {} as never);
		const [suggestion] = suggest.getSuggestions({
			query: '',
			editor,
			start: { line: 1, ch: 4 },
			end: { line: 1, ch: 5 },
		} as never);
		(suggest as unknown as { context: unknown }).context = {
			start: { line: 1, ch: 4 },
			end: { line: 1, ch: 5 },
			query: '',
			editor,
		};

		suggest.selectSuggestion(suggestion!);

		expect(transaction).toHaveBeenCalledWith({
			changes: [
				{
					from: { line: 1, ch: 4 },
					to: { line: 1, ch: 5 },
					text: '菜名:',
				},
			],
			selection: { from: { line: 1, ch: 7 } },
		});
	});

	it('inserts a negated column', () => {
		const suggest = suggestOf();
		const { editor, transaction } = editorFor(['```oneline', '#美食 -@', '```']);
		suggest.onTrigger({ line: 1, ch: 6 }, editor as never, {} as never);
		const [suggestion] = suggest.getSuggestions({
			query: '',
			editor,
			start: { line: 1, ch: 4 },
			end: { line: 1, ch: 6 },
		} as never);
		(suggest as unknown as { context: unknown }).context = {
			start: { line: 1, ch: 4 },
			end: { line: 1, ch: 6 },
			query: '',
			editor,
		};

		suggest.selectSuggestion(suggestion!);

		expect(transaction).toHaveBeenCalledWith({
			changes: [
				{
					from: { line: 1, ch: 4 },
					to: { line: 1, ch: 6 },
					text: '-菜名:',
				},
			],
			selection: { from: { line: 1, ch: 8 } },
		});
	});

	it('inserts a bare column name after hide-column:', () => {
		const suggest = suggestOf();
		const line = '#美食 hide-column: @';
		const { editor, transaction } = editorFor(['```oneline', line, '```']);
		const info = suggest.onTrigger(
			{ line: 1, ch: line.length },
			editor as never,
			{} as never,
		);
		expect(info).toMatchObject({
			start: { line: 1, ch: 16 },
			end: { line: 1, ch: 18 },
			query: '',
		});
		const suggestions = suggest.getSuggestions({
			query: '',
			editor,
			start: info?.start,
			end: info?.end,
		} as never);
		const price = suggestions.find(
			(suggestion) => suggestion.column.name === '价格',
		);
		if (!price) {
			throw new Error('price suggestion not found');
		}
		(suggest as unknown as { context: unknown }).context = {
			start: info?.start,
			end: info?.end,
			query: '',
			editor,
		};

		suggest.selectSuggestion(price);

		expect(transaction).toHaveBeenCalledWith({
			changes: [
				{
					from: { line: 1, ch: 16 },
					to: { line: 1, ch: 18 },
					text: '价格',
				},
			],
			selection: { from: { line: 1, ch: 18 } },
		});
	});

	it('inserts a bare column name after a hide-column comma', () => {
		const suggest = suggestOf();
		const line = '#美食 hide-column:价格, @';
		const { editor, transaction } = editorFor(['```oneline', line, '```']);
		const info = suggest.onTrigger(
			{ line: 1, ch: line.length },
			editor as never,
			{} as never,
		);
		expect(info).toMatchObject({
			start: { line: 1, ch: 19 },
			end: { line: 1, ch: 21 },
			query: '',
		});
		const suggestions = suggest.getSuggestions({
			query: '',
			editor,
			start: info?.start,
			end: info?.end,
		} as never);
		const rating = suggestions.find(
			(suggestion) => suggestion.column.name === '评分',
		);
		if (!rating) {
			throw new Error('rating suggestion not found');
		}
		(suggest as unknown as { context: unknown }).context = {
			start: info?.start,
			end: info?.end,
			query: '',
			editor,
		};

		suggest.selectSuggestion(rating);

		expect(transaction).toHaveBeenCalledWith({
			changes: [
				{
					from: { line: 1, ch: 19 },
					to: { line: 1, ch: 21 },
					text: '评分',
				},
			],
			selection: { from: { line: 1, ch: 21 } },
		});
	});

	it('inserts a bare column name after group-by:', () => {
		const suggest = suggestOf();
		const line = '#美食 group-by: @';
		const { editor, transaction } = editorFor(['```oneline', line, '```']);
		const info = suggest.onTrigger(
			{ line: 1, ch: line.length },
			editor as never,
			{} as never,
		);
		expect(info).toMatchObject({
			start: { line: 1, ch: 13 },
			end: { line: 1, ch: 15 },
			query: '',
		});
		const suggestions = suggest.getSuggestions({
			query: '',
			editor,
			start: info?.start,
			end: info?.end,
		} as never);
		const dish = suggestions.find(
			(suggestion) => suggestion.column.name === '菜名',
		);
		if (!dish) {
			throw new Error('dish suggestion not found');
		}
		(suggest as unknown as { context: unknown }).context = {
			start: info?.start,
			end: info?.end,
			query: '',
			editor,
		};

		suggest.selectSuggestion(dish);

		expect(transaction).toHaveBeenCalledWith({
			changes: [
				{
					from: { line: 1, ch: 13 },
					to: { line: 1, ch: 15 },
					text: '菜名',
				},
			],
			selection: { from: { line: 1, ch: 15 } },
		});
	});

	it('offers and inserts the special source option after group-by:', () => {
		const suggest = suggestOf();
		const line = '#美食 group-by: @';
		const { editor, transaction } = editorFor(['```oneline', line, '```']);
		const info = suggest.onTrigger(
			{ line: 1, ch: line.length },
			editor as never,
			{} as never,
		);
		const suggestions = suggest.getSuggestions({
			query: '',
			editor,
			start: info?.start,
			end: info?.end,
		} as never);
		const source = suggestions.find(
			(suggestion) => suggestion.insertText === 'source',
		);
		if (!source) {
			throw new Error('source suggestion not found');
		}
		expect(source.label).toBe('Source');
		(suggest as unknown as { context: unknown }).context = {
			start: info?.start,
			end: info?.end,
			query: '',
			editor,
		};

		suggest.selectSuggestion(source);

		expect(transaction).toHaveBeenCalledWith({
			changes: [
				{
					from: { line: 1, ch: 13 },
					to: { line: 1, ch: 15 },
					text: 'source',
				},
			],
			selection: { from: { line: 1, ch: 19 } },
		});
	});
});
