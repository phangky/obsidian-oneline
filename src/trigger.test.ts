import { describe, expect, it } from 'vitest';
import type { Editor } from 'obsidian';
import { MAX_TRIGGER_LENGTH } from './constants';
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

const foodie: TagProfile = {
	id: 'p2',
	tag: 'foodie',
	header: '#foodie | 🍜Dish',
	trigger: 'foodie',
	snippet: '#foodie | 🍜',
};

describe('isDelimiterChar', () => {
	it('treats punctuation and whitespace as delimiters', () => {
		expect(isDelimiterChar(' ')).toBe(true);
		expect(isDelimiterChar('\t')).toBe(true);
		expect(isDelimiterChar('\n')).toBe(true);
		expect(isDelimiterChar(',')).toBe(true);
		expect(isDelimiterChar('|')).toBe(true);
		expect(isDelimiterChar('。')).toBe(true);
	});

	it('keeps trigger characters out of delimiters', () => {
		expect(isDelimiterChar('a')).toBe(false);
		expect(isDelimiterChar('1')).toBe(false);
		expect(isDelimiterChar('_')).toBe(false);
		expect(isDelimiterChar('-')).toBe(false);
		expect(isDelimiterChar('美')).toBe(false);
		expect(isDelimiterChar('')).toBe(false);
	});
});

describe('findTriggerBefore', () => {
	it('finds a trigger at the start of the line', () => {
		const target = findTriggerBefore(';food', [food], ';');
		expect(target?.profile.tag).toBe('food');
		expect(target?.start).toBe(0);
		expect(target?.length).toBe(5);
	});

	it('requires a line start or whitespace before the prefix', () => {
		expect(findTriggerBefore('x ;food', [food], ';')?.start).toBe(2);
		expect(findTriggerBefore('\u3000;food', [food], ';')?.start).toBe(1);
		expect(findTriggerBefore('x;food', [food], ';')).toBeNull();
	});

	it('matches case-insensitively', () => {
		expect(findTriggerBefore(';FOOD', [food], ';')?.profile.tag).toBe('food');
	});

	it('uses the configured prefix', () => {
		expect(findTriggerBefore(':food', [food], ':')?.profile.tag).toBe('food');
		expect(findTriggerBefore('https://x/:food', [food], ':')).toBeNull();
	});

	it('prefers the longest matching trigger', () => {
		expect(findTriggerBefore(';foodie', [food, foodie], ';')?.profile.tag).toBe(
			'foodie',
		);
	});

	it('skips profiles without a trigger, header, or snippet', () => {
		const noTrigger: TagProfile = {
			id: 'p3',
			tag: 'sight',
			header: '#sight | 🏞️Name',
		};
		const noSnippet: TagProfile = { ...food, id: 'p4', snippet: undefined };
		const noHeader: TagProfile = { ...food, id: 'p5', header: '' };
		const longTrigger: TagProfile = {
			...food,
			id: 'p6',
			trigger: 'a'.repeat(MAX_TRIGGER_LENGTH + 1),
		};
		expect(findTriggerBefore(';food', [noTrigger], ';')).toBeNull();
		expect(findTriggerBefore(';food', [noSnippet], ';')).toBeNull();
		expect(findTriggerBefore(';food', [noHeader], ';')).toBeNull();
		expect(
			findTriggerBefore(
				`;${'a'.repeat(MAX_TRIGGER_LENGTH + 1)}`,
				[longTrigger],
				';',
			),
		).toBeNull();
	});
});

describe('findTriggerQuery', () => {
	it('finds the prefix and partial trigger', () => {
		expect(findTriggerQuery(';fo', ';')).toEqual({ start: 0, query: 'fo' });
		expect(findTriggerQuery('foo ;fo', ';')).toEqual({ start: 4, query: 'fo' });
		expect(findTriggerQuery(';', ';')).toEqual({ start: 0, query: '' });
	});

	it('requires a boundary and trigger characters', () => {
		expect(findTriggerQuery('foo;food', ';')).toBeNull();
		expect(findTriggerQuery(';foo bar', ';')).toBeNull();
	});
});

describe('isInsideInlineCode', () => {
	it('detects single and multi-backtick spans', () => {
		expect(isInsideInlineCode('`;food`', 1)).toBe(true);
		expect(isInsideInlineCode('`;food`', 0)).toBe(false);
		expect(isInsideInlineCode('``a|b``', 3)).toBe(true);
		expect(isInsideInlineCode('a `;food` b', 3)).toBe(true);
		expect(isInsideInlineCode('`;food` b', 8)).toBe(false);
	});
});

describe('prepareSnippet', () => {
	it('removes the cursor marker and returns its offset', () => {
		const prepared = prepareSnippet(`a${CURSOR_MARKER}b`);
		expect(prepared.text).toBe('ab');
		expect(prepared.cursorOffset).toBe(1);
	});

	it('puts the cursor at the end without a marker', () => {
		expect(prepareSnippet('abc')).toEqual({ text: 'abc', cursorOffset: 3 });
	});

	it('removes duplicate markers', () => {
		const prepared = prepareSnippet(
			`x${CURSOR_MARKER}y${CURSOR_MARKER}z`,
		);
		expect(prepared.text).toBe('xyz');
		expect(prepared.cursorOffset).toBe(1);
	});

	it('normalizes CRLF', () => {
		expect(prepareSnippet('a\r\nb')).toEqual({ text: 'a\nb', cursorOffset: 3 });
	});
});

describe('offsetToPosition', () => {
	it('stays on the first line', () => {
		expect(offsetToPosition('abc', 2, 0, 0)).toEqual({ line: 0, ch: 2 });
	});

	it('moves across inserted newlines', () => {
		expect(offsetToPosition('a\nb', 2, 5, 3)).toEqual({ line: 6, ch: 0 });
		expect(offsetToPosition('a\nb', 3, 5, 3)).toEqual({ line: 6, ch: 1 });
	});

	it('clamps an offset beyond the text', () => {
		expect(offsetToPosition('abc', 99, 1, 1)).toEqual({ line: 1, ch: 4 });
	});
});

describe('isTriggerAllowed', () => {
	it('allows normal lines and list items', () => {
		expect(isTriggerAllowed('line\n;food | a\n', 2, ';food | a', 0, ';food')).toBe(
			true,
		);
		expect(isTriggerAllowed('- ;food', 1, '- ;food', 2, ';food')).toBe(true);
	});

	it('rejects fenced code and frontmatter', () => {
		const fenced = ['```', ';food', '```'].join('\n');
		expect(isTriggerAllowed(fenced, 2, ';food', 0, ';food')).toBe(false);

		const frontmatter = ['---', ';food', '---'].join('\n');
		expect(isTriggerAllowed(frontmatter, 2, ';food', 0, ';food')).toBe(false);
	});

	it('rejects comments and inline code', () => {
		expect(isTriggerAllowed('%% ;food %%', 1, '%% ;food %%', 3, ';food')).toBe(
			false,
		);
		expect(isTriggerAllowed('`;food`', 1, '`;food`', 1, ';food')).toBe(false);
	});

	it('allows a token before an inline comment', () => {
		expect(
			isTriggerAllowed(';food %% note %%', 1, ';food %% note %%', 0, ';food'),
		).toBe(true);
	});
});

describe('expandTriggerBeforeCursor', () => {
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
		profiles: [food],
		scanMode: 'all',
		scopeFolders: [],
		rowsPerPage: 20,
	};

	it('replaces the token and moves the cursor in one transaction', () => {
		const calls: unknown[] = [];
		const editor = {
			getCursor: () => ({ line: 0, ch: 5 }),
			getLine: () => ';food',
			getValue: () => ';food',
			transaction: (transaction: unknown) => {
				calls.push(transaction);
			},
		} as unknown as Editor;

		expandTriggerBeforeCursor(editor, settings);

		expect(calls).toHaveLength(1);
		expect(calls[0]).toMatchObject({
			changes: [
				{
					from: { line: 0, ch: 0 },
					to: { line: 0, ch: 5 },
					text: '#food | 🍜',
				},
			],
			selection: { from: { line: 0, ch: 10 } },
		});
	});

	it('does nothing when the token is not before the cursor', () => {
		const calls: unknown[] = [];
		const editor = {
			getCursor: () => ({ line: 0, ch: 5 }),
			getLine: () => 'x;foo',
			getValue: () => 'x;foo',
			transaction: (transaction: unknown) => {
				calls.push(transaction);
			},
		} as unknown as Editor;

		expandTriggerBeforeCursor(editor, settings);
		expect(calls).toHaveLength(0);
	});
});
