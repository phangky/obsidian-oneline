// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import { MAX_TRIGGER_LENGTH } from './constants';
import { CURSOR_MARKER } from './settings-model';
import { TriggerSuggest } from './trigger-suggest';
import { installObsidianDom } from './test-utils/dom';
import { DEFAULT_SETTINGS } from './settings-model';
import type { OneLineSettings, TagProfile } from './types';

const food: TagProfile = {
	id: 'p1',
	tag: 'food',
	header: '#food | 🍜Dish',
	trigger: 'food',
	snippet: `#food | 🍜${CURSOR_MARKER}`,
};

const drink: TagProfile = {
	id: 'p2',
	tag: 'drink',
	header: '#drink | 🥤Drink',
	trigger: 'drink',
	snippet: '#drink | 🥤',
};

const noTrigger: TagProfile = {
	id: 'p3',
	tag: 'sight',
	header: '#sight | 🏞️Name',
	snippet: '#sight | 🏞️',
};

function makePlugin(profiles: TagProfile[] = [food, drink]): {
	plugin: {
		settings: OneLineSettings;
	};
} {
	return {
		plugin: {
			settings: {
				...DEFAULT_SETTINGS,
				profiles,
			},
		},
	};
}

function editorWith(lines: string[]) {
	const calls: unknown[] = [];
	return {
		calls,
		editor: {
			getLine: (line: number) => lines[line] ?? '',
			getValue: () => lines.join('\n'),
			transaction: (transaction: unknown) => calls.push(transaction),
		},
	};
}

beforeEach(() => {
	installObsidianDom();
	document.body.empty();
});

function suggestOf(profiles: TagProfile[] = [food, drink]) {
	const { plugin } = makePlugin(profiles);
	return new TriggerSuggest({} as never, plugin as never);
}

describe('TriggerSuggest.onTrigger', () => {
	it('suggests a matching trigger', () => {
		const suggest = suggestOf();
		const { editor } = editorWith([';fo']);
		const info = suggest.onTrigger(
			{ line: 0, ch: 3 },
			editor as never,
			{} as never,
		);
		expect(info).toEqual({
			start: { line: 0, ch: 0 },
			end: { line: 0, ch: 3 },
			query: 'fo',
		});
	});

	it('returns null without a file, profiles, query, or match', () => {
		const suggest = suggestOf();
		const { editor } = editorWith([';fo']);
		expect(suggest.onTrigger({ line: 0, ch: 3 }, editor as never, null)).toBeNull();

		const empty = suggestOf([]);
		expect(
			empty.onTrigger({ line: 0, ch: 3 }, editor as never, {} as never),
		).toBeNull();

		const noQuery = suggestOf();
		const bare = editorWith([';']);
		expect(
			noQuery.onTrigger({ line: 0, ch: 1 }, bare.editor as never, {} as never),
		).toBeNull();

		const noMatch = editorWith([';zz']);
		expect(
			suggest.onTrigger({ line: 0, ch: 3 }, noMatch.editor as never, {} as never),
		).toBeNull();
	});

	it('requires a boundary and ignores code, comments, and inline code', () => {
		const suggest = suggestOf();
		const boundary = editorWith(['x;fo']);
		expect(
			suggest.onTrigger(
				{ line: 0, ch: 4 },
				boundary.editor as never,
				{} as never,
			),
		).toBeNull();

		const fenced = editorWith(['```', ';fo', '```']);
		expect(
			suggest.onTrigger({ line: 1, ch: 3 }, fenced.editor as never, {} as never),
		).toBeNull();

		const inline = editorWith(['`;fo`']);
		expect(
			suggest.onTrigger({ line: 0, ch: 3 }, inline.editor as never, {} as never),
		).toBeNull();

		const comment = editorWith(['%% ;fo %%']);
		expect(
			suggest.onTrigger(
				{ line: 0, ch: 5 },
				comment.editor as never,
				{} as never,
			),
		).toBeNull();
	});

	it('uses the configured prefix', () => {
		const { plugin } = makePlugin();
		plugin.settings.prefix = ':';
		const suggest = new TriggerSuggest({} as never, plugin as never);
		const { editor } = editorWith([':fo']);
		expect(
			suggest.onTrigger({ line: 0, ch: 3 }, editor as never, {} as never),
		).toMatchObject({ query: 'fo' });
	});
});

describe('TriggerSuggest suggestions', () => {
	it('filters active profiles by the typed query', () => {
		const noHeader: TagProfile = {
			...drink,
			id: 'p4',
			tag: 'sight',
			trigger: 'sight',
			header: '',
		};
		const longTrigger: TagProfile = {
			...drink,
			id: 'p5',
			tag: 'long',
			trigger: 'x'.repeat(MAX_TRIGGER_LENGTH + 1),
		};
		const suggest = suggestOf([food, drink, noTrigger, noHeader, longTrigger]);
		const context = { query: 'd' } as never;
		expect(
			suggest.getSuggestions(context).map((suggestion) => suggestion.label),
		).toEqual([';drink']);
		expect(suggest.getSuggestions({ query: 'sight' } as never)).toEqual([]);
		expect(suggest.getSuggestions({ query: 'xxxxx' } as never)).toEqual([]);
	});

	it('renders label, tag, preview, and hint without the cursor marker', () => {
		const suggest = suggestOf();
		const el = document.createElement('div');
		const [suggestion] = suggest.getSuggestions({ query: 'f' } as never);
		suggest.renderSuggestion(suggestion!, el);
		expect(el.querySelector('.oneline-suggest-label')?.textContent).toBe(
			';food',
		);
		expect(el.querySelector('.oneline-suggest-tag')?.textContent).toBe('#food');
		expect(el.querySelector('.oneline-suggest-preview')?.textContent).toBe('🍜');
		expect(el.querySelector('.oneline-suggest-hint')?.textContent).toBe(
			'Enter or Tab to insert; or finish with a delimiter.',
		);
	});

	it('inserts the prepared snippet and moves the cursor', () => {
		const suggest = suggestOf();
		const { editor, calls } = editorWith([';foo']);
		const [suggestion] = suggest.getSuggestions({ query: 'foo' } as never);
		const context = {
			start: { line: 0, ch: 0 },
			end: { line: 0, ch: 4 },
			query: 'foo',
			editor,
		};
		(suggest as unknown as { context: unknown }).context = context;

		suggest.selectSuggestion(suggestion!);

		expect(calls).toHaveLength(1);
		expect(calls[0]).toMatchObject({
			changes: [
				{
					from: { line: 0, ch: 0 },
					to: { line: 0, ch: 4 },
					text: '#food | 🍜',
				},
			],
			selection: { from: { line: 0, ch: 10 } },
		});
	});

	it('does nothing without a context', () => {
		const suggest = suggestOf();
		const [suggestion] = suggest.getSuggestions({ query: 'food' } as never);
		expect(() => suggest.selectSuggestion(suggestion!)).not.toThrow();
	});
});
