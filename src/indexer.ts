import { TFile, TFolder } from 'obsidian';
import type { App, Plugin, TAbstractFile } from 'obsidian';
import {
	RecordIndex,
	isPathIncluded,
	schemaSignature,
} from './record-index';
import { buildSchemaMap } from './schema';
import type {
	OneLineIssue,
	OneLineSettings,
	SchemaMapResult,
	TagSchema,
} from './types';

const DEBOUNCE_MS = 300;
const BATCH_SIZE = 10;

export type IndexerStatus = 'idle' | 'building' | 'ready';

export class OneLineIndexer {
	private readonly app: App;
	private readonly plugin: Plugin;
	private settings: OneLineSettings;
	private schemas: SchemaMapResult = { schemas: new Map(), issues: [] };
	private wantedTags = new Set<string>();
	private currentIndex = new RecordIndex();
	private listeners = new Set<() => void>();
	private pendingPaths = new Set<string>();
	private timer: number | null = null;
	private generation = 0;
	private started = false;
	private layoutReady = false;
	private disposed = false;
	private building = false;
	private rebuildAfter = false;
	private status: IndexerStatus = 'idle';

	constructor(app: App, plugin: Plugin, settings: OneLineSettings) {
		this.app = app;
		this.plugin = plugin;
		this.settings = settings;
		this.applySchemas(settings);
	}

	start(): void {
		if (this.started || this.disposed) {
			return;
		}
		this.started = true;
		this.app.workspace.onLayoutReady(() => {
			if (this.disposed) {
				return;
			}
			this.layoutReady = true;
			this.registerEvents();
			void this.rebuild();
		});
	}

	updateSettings(settings: OneLineSettings): void {
		const schemaChanged =
			schemaSignature(this.settings.profiles) !==
			schemaSignature(settings.profiles);
		const foldersChanged =
			folderSignature(this.settings) !== folderSignature(settings);
		this.settings = settings;
		this.applySchemas(settings);
		if (!this.layoutReady || this.disposed) {
			return;
		}
		if (schemaChanged || foldersChanged) {
			void this.rebuild();
			return;
		}
		this.notify();
	}

	onChange(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	}

	getIndex(): RecordIndex {
		return this.currentIndex;
	}

	getSchemas(): ReadonlyMap<string, TagSchema> {
		return this.schemas.schemas;
	}

	getStatus(): IndexerStatus {
		return this.status;
	}

	getSchemaIssues(): OneLineIssue[] {
		return [...this.schemas.issues];
	}

	dispose(): void {
		this.disposed = true;
		this.generation += 1;
		this.clearTimer();
		this.pendingPaths.clear();
		this.listeners.clear();
		this.building = false;
		this.status = 'idle';
	}

	private applySchemas(settings: OneLineSettings): void {
		const result = buildSchemaMap(settings.profiles);
		this.schemas = result;
		this.wantedTags = new Set(
			[...result.schemas.keys()].map((tag) => `#${tag.toLowerCase()}`),
		);
	}

	private registerEvents(): void {
		this.plugin.registerEvent(
			this.app.vault.on('create', (file) => this.onFileChanged(file)),
		);
		this.plugin.registerEvent(
			this.app.vault.on('modify', (file) => this.onFileChanged(file)),
		);
		this.plugin.registerEvent(
			this.app.vault.on('delete', (file) => this.onFileDeleted(file)),
		);
		this.plugin.registerEvent(
			this.app.vault.on('rename', (file, oldPath) =>
				this.onFileRenamed(file, oldPath),
			),
		);
	}

	private onFileChanged(file: TAbstractFile): void {
		if (this.disposed || file instanceof TFolder) {
			return;
		}
		if (!(file instanceof TFile) || file.extension !== 'md') {
			return;
		}
		if (!this.isIncluded(file.path)) {
			if (this.currentIndex.removeFile(file.path)) {
				this.notify();
			}
			return;
		}
		this.schedule(file.path);
	}

	private onFileDeleted(file: TAbstractFile): void {
		if (this.disposed) {
			return;
		}
		if (file instanceof TFolder) {
			void this.rebuild();
			return;
		}
		if (!(file instanceof TFile) || file.extension !== 'md') {
			return;
		}
		if (this.currentIndex.removeFile(file.path)) {
			this.notify();
		}
		if (this.building) {
			this.rebuildAfter = true;
		}
	}

	private onFileRenamed(file: TAbstractFile, oldPath: string): void {
		if (this.disposed) {
			return;
		}
		if (file instanceof TFolder) {
			void this.rebuild();
			return;
		}
		if (!(file instanceof TFile) || file.extension !== 'md') {
			return;
		}
		if (this.currentIndex.removeFile(oldPath)) {
			this.notify();
		}
		if (!this.isIncluded(file.path)) {
			if (this.building) {
				this.rebuildAfter = true;
			}
			return;
		}
		this.schedule(file.path);
	}

	private isIncluded(path: string): boolean {
		return isPathIncluded(
			path,
			this.settings.scopeFolders,
			this.settings.scanMode,
		);
	}

	private schedule(path: string): void {
		if (this.disposed) {
			return;
		}
		if (this.building) {
			this.rebuildAfter = true;
			return;
		}
		this.pendingPaths.add(path);
		this.scheduleFlush();
	}

	private scheduleFlush(): void {
		this.clearTimer();
		this.timer = window.setTimeout(() => {
			this.timer = null;
			void this.flushPending();
		}, DEBOUNCE_MS);
	}

	private clearTimer(): void {
		if (this.timer !== null) {
			window.clearTimeout(this.timer);
			this.timer = null;
		}
	}

	private async flushPending(): Promise<void> {
		if (this.disposed || this.building) {
			return;
		}
		const paths = [...this.pendingPaths];
		this.pendingPaths.clear();
		if (paths.length === 0) {
			return;
		}

		let changed = false;
		for (const path of paths) {
			if (this.disposed) {
				return;
			}
			const file = this.app.vault.getAbstractFileByPath(path);
			if (
				!(file instanceof TFile) ||
				file.extension !== 'md' ||
				!this.isIncluded(file.path)
			) {
				changed = this.currentIndex.removeFile(path) || changed;
				continue;
			}
			await this.indexFile(file, this.currentIndex, false);
			changed = true;
		}

		if (changed) {
			this.notify();
		}
		if (this.pendingPaths.size > 0) {
			this.scheduleFlush();
		}
	}

	private async indexFile(
		file: TFile,
		index: RecordIndex,
		prefilter: boolean,
	): Promise<void> {
		try {
			if (prefilter && !this.shouldReadFile(file)) {
				return;
			}
			const content = await this.app.vault.cachedRead(file);
			index.indexFile(file.path, content);
		} catch {
			index.removeFile(file.path);
		}
	}

	async rebuild(): Promise<void> {
		if (this.disposed) {
			return;
		}
		const generation = ++this.generation;
		this.building = true;
		this.rebuildAfter = false;
		this.status = 'building';
		this.notify();

		const next = new RecordIndex();
		next.setSchemas(this.schemas);

		try {
			if (this.schemas.schemas.size > 0) {
				const files = this.app.vault
					.getMarkdownFiles()
					.filter((file) => this.isIncluded(file.path));
				for (let start = 0; start < files.length; start += BATCH_SIZE) {
					if (this.disposed || generation !== this.generation) {
						return;
					}
					const batch = files.slice(start, start + BATCH_SIZE);
					await Promise.all(
						batch.map((file) => this.indexFile(file, next, true)),
					);
					await yieldToMain();
				}
			}
			if (this.disposed || generation !== this.generation) {
				return;
			}
			this.currentIndex = next;
		} catch {
			// Keep the previous index when a rebuild fails.
		} finally {
			if (!this.disposed && generation === this.generation) {
				this.building = false;
				this.status = 'ready';
				this.notify();
				if (this.rebuildAfter) {
					this.rebuildAfter = false;
					void this.rebuild();
				}
			}
		}
	}

	private shouldReadFile(file: TFile): boolean {
		const cache = this.app.metadataCache.getFileCache(file);
		if (!cache) {
			return true;
		}
		const tags = cache.tags ?? [];
		if (tags.length === 0) {
			return false;
		}
		return tags.some((tag) => this.wantedTags.has(tag.tag.toLowerCase()));
	}

	private notify(): void {
		for (const listener of this.listeners) {
			try {
				listener();
			} catch {
				// Keep other listeners running.
			}
		}
	}
}

function folderSignature(settings: OneLineSettings): string {
	return JSON.stringify({
		mode: settings.scanMode,
		folders: settings.scopeFolders,
	});
}

function yieldToMain(): Promise<void> {
	return new Promise((resolve) => {
		window.setTimeout(resolve, 0);
	});
}
