// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EditorState, Transaction } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { createTriggerExtension } from './trigger-editor';
import { installObsidianDom } from './test-utils/dom';
import { DEFAULT_SETTINGS, CURSOR_MARKER } from './settings-model';
import type { OneLineSettings, TagProfile } from './types';

const food: TagProfile = {
	id: 'p1',
	tag: 'food',
	header: '#food | 🍜Dish',
	trigger: 'food',
	snippet: `#food | 🍜${CURSOR_MARKER}`,
};

const settings: OneLineSettings = {
	...DEFAULT_SETTINGS,
	profiles: [food],
};

let view: EditorView;

function createView(doc: string, autoExpand = true): EditorView {
	return new EditorView({
		state: EditorState.create({
			doc,
			extensions: [
				createTriggerExtension({
					settings: { ...settings, autoExpand },
				} as never),
			],
		}),
		parent: document.body,
	});
}

function input(
	target: EditorView,
	from: number,
	text: string,
	cursor = from + text.length,
): void {
	target.dispatch({
		changes: { from, insert: text },
		selection: { anchor: cursor },
		annotations: Transaction.userEvent.of('input.type'),
	});
}

beforeEach(() => {
	installObsidianDom();
	document.body.empty();
});

afterEach(() => {
	view?.destroy();
});

describe('createTriggerExtension', () => {
	it('expands a trigger after a delimiter', async () => {
		view = createView('');
		input(view, 0, ';food ');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(view.state.doc.toString()).toBe('#food | 🍜 ');
		expect(view.state.selection.main.head).toBe(10);
	});

	it('does not expand when auto-expand is off', async () => {
		view = createView('', false);
		input(view, 0, ';food ');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(view.state.doc.toString()).toBe(';food ');
	});

	it('expands the previous line after Enter', async () => {
		view = createView(';food');
		input(view, 5, '\n');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(view.state.doc.toString()).toBe('#food | 🍜\n');
	});

	it('keeps a list prefix when expanding', async () => {
		view = createView('- ;food');
		input(view, 7, ' ');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(view.state.doc.toString()).toBe('- #food | 🍜 ');
	});

	it('does not expand inside fenced code, inline code, or comments', async () => {
		view = createView('```\n');
		input(view, 4, ';food ');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(view.state.doc.toString()).toBe('```\n;food ');
		view.destroy();

		document.body.empty();
		view = createView('`');
		input(view, 1, ';food ');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(view.state.doc.toString()).toBe('`;food ');
		view.destroy();

		document.body.empty();
		view = createView('%% ');
		input(view, 3, ';food ');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(view.state.doc.toString()).toBe('%% ;food ');
	});

	it('expands after other delimiters but not inside a word', async () => {
		view = createView('');
		input(view, 0, ';food,');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(view.state.doc.toString()).toBe('#food | 🍜,');
		view.destroy();

		document.body.empty();
		view = createView('x');
		input(view, 1, ';food ');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(view.state.doc.toString()).toBe('x;food ');
	});
});
