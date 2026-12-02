// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import { TFolder, TFile } from 'obsidian';
import { OneLineIndexer } from './indexer';
import { DEFAULT_SETTINGS } from './settings-model';
import type { OneLineSettings, TagProfile } from './types';

const profile: TagProfile = {
	id: 'p1',
	tag: 'food',
	header: '#food | 🍜Dish | 📍Place',
	trigger: 'food',
	snippet: '#food | 🍜',
};

type VaultHandler = (...args: unknown[]) => void;

function makeFile(path: string): TFile {
	const file = new TFile();
	file.path = path;
	file.extension = 'md';
	return file;
}

function makeFolder(path: string): TFolder {
	const folder = new TFolder();
	folder.path = path;
	return folder;
}

class FakeVault {
	files = new Map<string, TFile>();
	contents = new Map<string, string>();
	handlers = new Map<string, Set<VaultHandler>>();
	reads: string[] = [];

	on(event: string, handler: VaultHandler): unknown {
		const handlers = this.handlers.get(event) ?? new Set<VaultHandler>();
		handlers.add(handler);
		this.handlers.set(event, handlers);
		return { event, handler };
	}

	emit(event: string, ...args: unknown[]): void {
		for (const handler of this.handlers.get(event) ?? []) {
			handler(...args);
		}
	}

	add(path: string, content: string): TFile {
		const file = makeFile(path);
		this.files.set(path, file);
		this.contents.set(path, content);
		return file;
	}

	rename(file: TFile, path: string): TFile {
		this.files.delete(file.path);
		const next = makeFile(path);
		this.files.set(path, next);
		this.contents.set(path, this.contents.get(file.path) ?? '');
		this.contents.delete(file.path);
		return next;
	}

	getMarkdownFiles(): TFile[] {
		return [...this.files.values()].filter((file) => file.extension === 'md');
	}

	getAbstractFileByPath(path: string): TFile | undefined {
		return this.files.get(path);
	}

	async cachedRead(file: TFile): Promise<string> {
		this.reads.push(file.path);
		return this.contents.get(file.path) ?? '';
	}
}

class FakeMetadataCache {
	tags = new Map<string, string[] | null>();

	getFileCache(file: TFile): { tags: { tag: string }[] } | null {
		if (!this.tags.has(file.path)) {
			return null;
		}
		const tags = this.tags.get(file.path);
		if (tags === null || tags === undefined) {
			return null;
		}
		return { tags: tags.map((tag) => ({ tag })) };
	}
}

function makeSettings(patch: Partial<OneLineSettings> = {}): OneLineSettings {
	return {
		...DEFAULT_SETTINGS,
		profiles: [profile],
		...patch,
	};
}

function createHarness(settings = makeSettings()) {
	const vault = new FakeVault();
	const metadataCache = new FakeMetadataCache();
	const registered: unknown[] = [];
	const app = {
		workspace: {
			onLayoutReady: (callback: () => void) => callback(),
		},
		vault,
		metadataCache,
	};
	const plugin = {
		registerEvent: (ref: unknown) => {
			registered.push(ref);
			return ref;
		},
	};
	const indexer = new OneLineIndexer(app as never, plugin as never, settings);
	return { app, vault, metadataCache, plugin, indexer, registered };
}

async function settle(): Promise<void> {
	await vi.runAllTimersAsync();
	await Promise.resolve();
	await vi.runAllTimersAsync();
}

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('OneLineIndexer', () => {
	it('scans included Markdown files on layout ready', async () => {
		const { vault, indexer } = createHarness();
		vault.add('food.md', '#food | 🍜Laksa | 📍Kuching');
		vault.add('sight.md', '#sight | 🏞️Museum');
		indexer.start();
		await settle();

		expect(indexer.getStatus()).toBe('ready');
		expect(indexer.getSchemas().has('food')).toBe(true);
		expect(
			indexer
				.getIndex()
				.getRecords('food')
				.map((record) => record.cells[0]),
		).toEqual(['🍜Laksa']);
	});

	it('prefilters with metadata cache and still reads uncached files', async () => {
		const { vault, metadataCache, indexer } = createHarness();
		vault.add('tagged.md', '#food | 🍜A | 📍X');
		vault.add('untagged.md', '#food | 🍜B | 📍X');
		vault.add('uncached.md', '#food | 🍜C | 📍X');
		metadataCache.tags.set('tagged.md', ['#food']);
		metadataCache.tags.set('untagged.md', []);
		indexer.start();
		await settle();

		expect(vault.reads).toContain('tagged.md');
		expect(vault.reads).toContain('uncached.md');
		expect(vault.reads).not.toContain('untagged.md');
		expect(indexer.getIndex().getRecords('food')).toHaveLength(2);
	});

	it('updates after create, modify, rename, and delete events', async () => {
		const { vault, indexer } = createHarness();
		indexer.start();
		await settle();

		const created = vault.add('new.md', '#food | 🍜Created | 📍X');
		vault.emit('create', created);
		await settle();
		expect(indexer.getIndex().getRecords('food')).toHaveLength(1);

		vault.contents.set('new.md', '#food | 🍜Changed | 📍X');
		vault.emit('modify', created);
		await settle();
		expect(indexer.getIndex().getRecords('food')[0]?.cells[0]).toBe('🍜Changed');

		const renamed = vault.rename(created, 'renamed.md');
		vault.emit('rename', renamed, 'new.md');
		await settle();
		expect(indexer.getIndex().getRecords('food')[0]?.sourcePath).toBe(
			'renamed.md',
		);

		vault.emit('delete', renamed);
		await settle();
		expect(indexer.getIndex().getRecords('food')).toEqual([]);
	});

	it('debounces rapid changes and ignores non-markdown files', async () => {
		const { vault, indexer } = createHarness();
		const file = vault.add('food.md', '#food | 🍜One | 📍X');
		indexer.start();
		await settle();

		vault.contents.set('food.md', '#food | 🍜Two | 📍X');
		vault.emit('modify', file);
		vault.contents.set('food.md', '#food | 🍜Three | 📍X');
		vault.emit('modify', file);
		await vi.advanceTimersByTimeAsync(299);
		expect(indexer.getIndex().getRecords('food')[0]?.cells[0]).toBe('🍜One');
		await vi.advanceTimersByTimeAsync(1);
		await settle();
		expect(indexer.getIndex().getRecords('food')[0]?.cells[0]).toBe('🍜Three');

		const text = { path: 'notes.txt', extension: 'txt' };
		vault.emit('modify', text);
		await settle();
		expect(indexer.getIndex().getRecords('food')).toHaveLength(1);
	});

	it('rebuilds when the scan scope changes', async () => {
		const { vault, indexer } = createHarness(
			makeSettings({ scanMode: 'include', scopeFolders: ['Docs'] }),
		);
		vault.add('Docs/food.md', '#food | 🍜Inside | 📍X');
		vault.add('Other/food.md', '#food | 🍜Outside | 📍X');
		indexer.start();
		await settle();
		expect(indexer.getIndex().getRecords('food')).toHaveLength(1);

		indexer.updateSettings(
			makeSettings({ scanMode: 'exclude', scopeFolders: ['Docs'] }),
		);
		await settle();
		expect(
			indexer.getIndex().getRecords('food').map((record) => record.cells[0]),
		).toEqual(['🍜Outside']);
	});

	it('rebuilds after additive schema changes but only notifies after trigger changes', async () => {
		const { indexer } = createHarness();
		indexer.start();
		await settle();

		const rebuild = vi.spyOn(indexer, 'rebuild');
		indexer.updateSettings(
			makeSettings({ profiles: [{ ...profile, trigger: 'food' }] }),
		);
		expect(rebuild).not.toHaveBeenCalled();

		indexer.updateSettings(
			makeSettings({ profiles: [{ ...profile, header: '#food | 🍜Dish' }] }),
		);
		expect(rebuild).toHaveBeenCalledTimes(1);
		await settle();
		expect(indexer.getSchemas().get('food')?.columns).toHaveLength(1);
	});

	it('rebuilds when a folder is deleted or renamed', async () => {
		const { vault, indexer } = createHarness();
		indexer.start();
		await settle();

		vault.emit('delete', makeFolder('Docs'));
		await settle();
		expect(indexer.getStatus()).toBe('ready');

		vault.emit('rename', makeFolder('New'), 'Old');
		await settle();
		expect(indexer.getStatus()).toBe('ready');
	});

	it('removes files that leave the scope and supports dispose', async () => {
		const { vault, indexer } = createHarness(
			makeSettings({ scanMode: 'include', scopeFolders: ['Docs'] }),
		);
		const file = vault.add('Docs/food.md', '#food | 🍜Inside | 📍X');
		indexer.start();
		await settle();
		expect(indexer.getIndex().getRecords('food')).toHaveLength(1);

		indexer.updateSettings(
			makeSettings({ scanMode: 'include', scopeFolders: ['Other'] }),
		);
		await settle();
		expect(indexer.getIndex().getRecords('food')).toEqual([]);

		vault.contents.set('Docs/food.md', '#food | 🍜Later | 📍X');
		vault.emit('modify', file);
		indexer.dispose();
		await settle();
		expect(indexer.getIndex().getRecords('food')).toEqual([]);
		expect(indexer.getStatus()).toBe('idle');
	});

	it('exposes schema issues and notifies listeners', async () => {
		const invalid: TagProfile = {
			id: 'bad',
			tag: 'food',
			header: '#food | 🍜',
		};
		const { indexer } = createHarness(
			makeSettings({ profiles: [invalid] }),
		);
		const listener = vi.fn();
		indexer.onChange(listener);
		indexer.start();
		await settle();
		expect(indexer.getSchemaIssues().some((issue) => issue.code === 'column-name')).toBe(
			true,
		);
		expect(listener).toHaveBeenCalled();
	});
});
