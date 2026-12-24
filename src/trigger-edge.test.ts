import { describe, expect, it } from 'vitest';
import type { Editor } from 'obsidian';
import { CURSOR_MARKER } from './settings-model';
import {
	expandTriggerBeforeCursor,
	findTriggerBefore,
	findTriggerQuery,
	isDelimiterChar,
	isInsideInlineCode,
	isTriggerAllowed,
	offsetToPosition,
	prepareSnippet,
} from './trigger';
import type { OneLineSettings, TagProfile } from './types';

const food: TagProfile = {
	id: 'p1',
	tag: 'food',
	header: '#food | 🍜Dish',
	trigger: 'food',
	snippet: `#food | 🍜${CURSOR_MARKER}`,
};

const unicode: TagProfile = {
	id: 'p2',
	tag: '美食',
	header: '#美食 | 🍜菜名',
	trigger: '美食',
	snippet: '#美食 | 🍜',
};

const settings: OneLineSettings = {
	version: 1,
	prefix: ';',
	autoExpand: true,
	hideCellIcons: false,
	titleStyle: 'chips',
	headerStyle: 'continuous',
	sourceColumn: 'first',
	sourceLabel: 'title',
	sourceHeader: '',
	sourceStyle: 'truncate',
	totalRowStyle: 'normal',
	groupEmptyLabel: '',
	groupRepeatLabel: '.',
	profiles: [food, unicode],
	scanMode: 'all',
	scopeFolders: [],
	rowsPerPage: 20,
};

describe('trigger edge cases', () => {
	it('supports Unicode and emoji prefixes', () => {
		expect(findTriggerBefore(';美食', [unicode], ';')?.profile.tag).toBe('美食');
		expect(findTriggerQuery(';美', ';')).toEqual({ start: 0, query: '美' });
		expect(findTriggerBefore('🪄food', [food], '🪄')?.start).toBe(0);
		expect(findTriggerQuery('🪄fo', '🪄')).toEqual({ start: 0, query: 'fo' });
	});

	it('uses the last prefix and validates trigger-query characters', () => {
		expect(findTriggerQuery('a ;foo ;ba', ';')).toEqual({ start: 7, query: 'ba' });
		expect(findTriggerQuery(';foo.bar', ';')).toBeNull();
		expect(findTriggerQuery(';foo_bar-1', ';')).toEqual({
			start: 0,
			query: 'foo_bar-1',
		});
	});

	it('rejects a trigger before a non-space character', () => {
		expect(findTriggerBefore('x;food', [food], ';')).toBeNull();
		expect(findTriggerBefore(';food ', [food], ';')).toBeNull();
	});

	it('treats CJK and emoji as query text but punctuation as delimiters', () => {
		expect(isDelimiterChar('中')).toBe(false);
		expect(isDelimiterChar('，')).toBe(true);
		expect(isDelimiterChar('🪄')).toBe(true);
	});

	it('handles unmatched inline code and code positions', () => {
		expect(isInsideInlineCode('`;food', 3)).toBe(true);
		expect(isInsideInlineCode('a `b` ;food', 8)).toBe(false);
	});
});

describe('prepareSnippet edge cases', () => {
	it('handles a marker at the start and end', () => {
		expect(prepareSnippet(`${CURSOR_MARKER}abc`)).toEqual({
			text: 'abc',
			cursorOffset: 0,
		});
		expect(prepareSnippet(`abc${CURSOR_MARKER}`)).toEqual({
			text: 'abc',
			cursorOffset: 3,
		});
		expect(prepareSnippet(CURSOR_MARKER)).toEqual({ text: '', cursorOffset: 0 });
	});
});

describe('offsetToPosition edge cases', () => {
	it('clamps negative and empty offsets', () => {
		expect(offsetToPosition('abc', -10, 3, 4)).toEqual({ line: 3, ch: 4 });
		expect(offsetToPosition('', 0, 0, 0)).toEqual({ line: 0, ch: 0 });
	});
});

describe('isTriggerAllowed edge cases', () => {
	it('allows quotes, tasks, and blockquotes', () => {
		expect(isTriggerAllowed('> ;food', 1, '> ;food', 2, ';food')).toBe(true);
		expect(
			isTriggerAllowed('- [ ] ;food', 1, '- [ ] ;food', 6, ';food'),
		).toBe(true);
	});

	it('rejects tilde fences, HTML comments, and inline code', () => {
		expect(isTriggerAllowed('~~~\n;food\n~~~', 2, ';food', 0, ';food')).toBe(
			false,
		);
		expect(
			isTriggerAllowed('<!-- ;food -->', 1, '<!-- ;food -->', 5, ';food'),
		).toBe(false);
		expect(isTriggerAllowed('`;food`', 1, '`;food`', 1, ';food')).toBe(false);
	});

	it('rejects a token that is not present after comment stripping', () => {
		expect(isTriggerAllowed(';food %% ;food %%', 1, ';food %% ;food %%', 0, ';food')).toBe(
			true,
		);
		expect(isTriggerAllowed('%% ;food %%', 1, '%% ;food %%', 3, ';food')).toBe(
			false,
		);
	});
});

describe('expandTriggerBeforeCursor edge cases', () => {
	it('expands after a blockquote prefix', () => {
		const calls: unknown[] = [];
		const line = '> ;food';
		const editor = {
			getCursor: () => ({ line: 0, ch: line.length }),
			getLine: () => line,
			getValue: () => line,
			transaction: (transaction: unknown) => {
				calls.push(transaction);
			},
		} as unknown as Editor;

		expandTriggerBeforeCursor(editor, settings);

		expect(calls).toHaveLength(1);
		expect(calls[0]).toMatchObject({
			changes: [{ from: { line: 0, ch: 2 }, to: { line: 0, ch: 7 } }],
		});
	});

	it('does nothing when the snippet is empty or the line is not allowed', () => {
		const noSnippet = { ...food, snippet: undefined };
		const calls: unknown[] = [];
		const editor = {
			getCursor: () => ({ line: 0, ch: 5 }),
			getLine: () => ';food',
			getValue: () => ';food',
			transaction: (transaction: unknown) => calls.push(transaction),
		} as unknown as Editor;

		expandTriggerBeforeCursor(editor, {
			...settings,
			profiles: [noSnippet],
		});
		expect(calls).toHaveLength(0);

		const fenced = '```\n;food';
		const fencedEditor = {
			getCursor: () => ({ line: 1, ch: 5 }),
			getLine: (line: number) => fenced.split('\n')[line] ?? '',
			getValue: () => fenced,
			transaction: (transaction: unknown) => calls.push(transaction),
		} as unknown as Editor;
		expandTriggerBeforeCursor(fencedEditor, settings);
		expect(calls).toHaveLength(0);
	});

	it('returns without a transaction when there is no trigger', () => {
		const calls: unknown[] = [];
		const editor = {
			getCursor: () => ({ line: 0, ch: 4 }),
			getLine: () => 'food',
			getValue: () => 'food',
			transaction: (transaction: unknown) => calls.push(transaction),
		} as unknown as Editor;
		expandTriggerBeforeCursor(editor, settings);
		expect(calls).toHaveLength(0);
	});
});
