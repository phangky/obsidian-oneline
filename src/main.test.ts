// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import { MarkdownView, TFile, TFolder } from 'obsidian';
import OneLinePlugin from './main';
import { DEFAULT_SETTINGS, validateProfile } from './settings-model';
import { installObsidianDom } from './test-utils/dom';
import type { OneLineSettings } from './types';

function makeFile(path: string): TFile {
	const file = new TFile();
	file.path = path;
	file.extension = 'md';
	return file;
}

function pluginWithApp(app: unknown): OneLinePlugin {
	const plugin = new OneLinePlugin(app as never, {} as never);
	plugin.app = app as never;
	return plugin;
}

function harness(options: {
	file?: unknown;
	view?: unknown;
	openError?: boolean;
} = {}) {
	const file = options.file;
	const openFile = options.openError
		? vi.fn(async () => {
				throw new Error('open failed');
			})
		: vi.fn(async () => {});
	const setCursor = vi.fn();
	const scrollIntoView = vi.fn();
	const leaf = { openFile, view: options.view };
	const app = {
		vault: {
			getAbstractFileByPath: vi.fn(() => file),
		},
		workspace: {
			getLeaf: vi.fn(() => leaf),
		},
	};
	return { app, openFile, setCursor, scrollIntoView };
}

function markdownView() {
	const view = new MarkdownView({} as never);
	view.editor = {
		setCursor: vi.fn(),
		scrollIntoView: vi.fn(),
	} as never;
	return view;
}

beforeEach(() => {
	installObsidianDom();
	document.body.empty();
});

describe('OneLinePlugin.openSource', () => {
	it('opens the file and moves to the source line', async () => {
		const file = makeFile('notes/food.md');
		const view = markdownView();
		const { app, openFile } = harness({ file, view });
		const plugin = pluginWithApp(app);

		await plugin.openSource('notes/food.md', 5);

		expect(openFile).toHaveBeenCalledWith(file, {
			eState: { line: 4 },
		});
		expect(view.editor.setCursor).toHaveBeenCalledWith({ line: 4, ch: 0 });
		expect(view.editor.scrollIntoView).toHaveBeenCalledWith(
			{
				from: { line: 4, ch: 0 },
				to: { line: 4, ch: 0 },
			},
			true,
		);
	});

	it('clamps a zero or negative line to the first line', async () => {
		const file = makeFile('notes/food.md');
		const view = markdownView();
		const { app } = harness({ file, view });
		const plugin = pluginWithApp(app);

		await plugin.openSource('notes/food.md', 0);
		expect(view.editor.setCursor).toHaveBeenCalledWith({ line: 0, ch: 0 });

		await plugin.openSource('notes/food.md', -4);
		expect(view.editor.setCursor).toHaveBeenLastCalledWith({ line: 0, ch: 0 });
	});

	it('does nothing for missing or non-file paths', async () => {
		const { app, openFile } = harness({ file: undefined });
		const plugin = pluginWithApp(app);
		await plugin.openSource('missing.md', 1);
		expect(openFile).not.toHaveBeenCalled();

		const folderHarness = harness({ file: (() => { const folder = new TFolder(); folder.path = 'notes'; return folder; })() });
		const folderPlugin = pluginWithApp(folderHarness.app);
		await folderPlugin.openSource('notes', 1);
		expect(folderHarness.openFile).not.toHaveBeenCalled();
	});

	it('swallows open errors and ignores non-Markdown views', async () => {
		const file = makeFile('notes/food.md');
		const errorHarness = harness({ file, openError: true });
		const errorPlugin = pluginWithApp(errorHarness.app);
		await expect(errorPlugin.openSource('notes/food.md', 1)).resolves.toBeUndefined();

		const otherHarness = harness({ file, view: {} });
		const otherPlugin = pluginWithApp(otherHarness.app);
		await otherPlugin.openSource('notes/food.md', 1);
		expect(otherHarness.openFile).toHaveBeenCalled();
	});
});

describe('OneLinePlugin settings', () => {
	it('normalizes loaded data', async () => {
		const plugin = pluginWithApp({});
		plugin.loadData = vi.fn(async () => ({
			sourceStyle: 'wrap',
			rowsPerPage: 999,
			prefix: ':',
		}));

		await plugin.loadSettings();

		expect(plugin.settings.sourceStyle).toBe('wrap');
		expect(plugin.settings.rowsPerPage).toBe(200);
		expect(plugin.settings.prefix).toBe(':');
	});

	it('adds a starter expenses profile on first install', async () => {
		const plugin = pluginWithApp({});
		const saveData = vi.fn(async () => {});
		plugin.loadData = vi.fn(async () => null);
		plugin.saveData = saveData;

		await plugin.loadSettings();

		expect(plugin.settings.profiles).toHaveLength(1);
		const starter = plugin.settings.profiles[0]!;
		expect(starter).toMatchObject({
			tag: 'expenses',
			trigger: 'exp',
			header:
				'#expenses | 📅Date | 🏷️Category | 📝Note | 💰Amount:right:sum',
			snippet: '#expenses | 📅${cursor} | 🏷️ | 📝 | 💰',
		});
		expect(saveData).toHaveBeenCalledWith(plugin.settings);
		expect(
			validateProfile(
				starter,
				plugin.settings.profiles,
				plugin.settings.prefix,
			),
		).toEqual({ errors: [], warnings: [] });
	});

	it('does not add a starter profile for existing settings data', async () => {
		const plugin = pluginWithApp({});
		const saveData = vi.fn(async () => {});
		plugin.loadData = vi.fn(async () => ({ profiles: [] }));
		plugin.saveData = saveData;

		await plugin.loadSettings();

		expect(plugin.settings.profiles).toEqual([]);
		expect(saveData).not.toHaveBeenCalled();
	});

	it('keeps existing profiles unchanged when loading settings', async () => {
		const existing = {
			id: 'p-food',
			tag: 'food',
			header: '#food | 🍜Dish | 📍Place',
			trigger: 'food',
			snippet: '#food | 🍜 | 📍',
		};
		const plugin = pluginWithApp({});
		plugin.loadData = vi.fn(async () => ({ profiles: [existing] }));

		await plugin.loadSettings();

		expect(plugin.settings.profiles).toEqual([existing]);
	});

	it('saves and forwards updated settings to the indexer', async () => {
		const plugin = pluginWithApp({});
		const updateSettings = vi.fn();
		const saveData = vi.fn(async () => {});
		plugin.saveData = saveData;
		plugin.indexer = { updateSettings } as never;
		const next: OneLineSettings = {
			...DEFAULT_SETTINGS,
			rowsPerPage: 10,
		};

		await plugin.updateSettings(next);

		expect(plugin.settings).toEqual(next);
		expect(saveData).toHaveBeenCalledWith(next);
		expect(updateSettings).toHaveBeenCalledWith(next);
	});
});

describe('OneLinePlugin lifecycle', () => {
	it('registers code block, settings, commands, editor integrations, and unloads', async () => {
		const app = {
			workspace: { onLayoutReady: vi.fn() },
			vault: {},
		};
		const plugin = pluginWithApp(app);
		plugin.loadData = vi.fn(async () => null);
		const addCommand = vi.fn();
		const addSettingTab = vi.fn();
		const registerCodeBlock = vi.fn();
		const registerExtension = vi.fn();
		const registerSuggest = vi.fn();
		plugin.addCommand = addCommand;
		plugin.addSettingTab = addSettingTab;
		plugin.registerMarkdownCodeBlockProcessor = registerCodeBlock;
		plugin.registerEditorExtension = registerExtension;
		plugin.registerEditorSuggest = registerSuggest;

		await plugin.onload();

		expect(addSettingTab).toHaveBeenCalledTimes(1);
		expect(registerCodeBlock).toHaveBeenCalledWith(
			'oneline',
			expect.any(Function),
		);
		expect(addCommand).toHaveBeenCalledTimes(2);
		expect(registerExtension).toHaveBeenCalledTimes(1);
		expect(registerSuggest).toHaveBeenCalledTimes(2);

		const processor = registerCodeBlock.mock.calls[0]?.[1] as (
			source: string,
			el: HTMLElement,
			ctx: { addChild: (child: unknown) => void },
		) => void;
		const addChild = vi.fn();
		processor('#food', document.createElement('div'), { addChild });
		expect(addChild).toHaveBeenCalledTimes(1);

		const dispose = vi.spyOn(plugin.indexer, 'dispose');
		plugin.onunload();
		expect(dispose).toHaveBeenCalledTimes(1);
	});
});
