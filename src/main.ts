import { MarkdownView, Notice, Plugin, TFile } from 'obsidian';
import { OneLineIndexer } from './indexer';
import { t } from './i18n';
import { ColumnSuggest } from './column-suggest';
import { OneLineBlock } from './render';
import { OneLineSettingTab } from './settings';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings-model';
import { createStarterProfile } from './starter-profile';
import { expandTriggerBeforeCursor } from './trigger';
import { createTriggerExtension } from './trigger-editor';
import { TriggerSuggest } from './trigger-suggest';
import type { OneLineSettings } from './types';

export default class OneLinePlugin extends Plugin {
	settings: OneLineSettings = DEFAULT_SETTINGS;
	indexer!: OneLineIndexer;

	async onload(): Promise<void> {
		await this.loadSettings();

		this.indexer = new OneLineIndexer(this.app, this, this.settings);

		this.registerMarkdownCodeBlockProcessor('oneline', (source, el, ctx) => {
			ctx.addChild(new OneLineBlock(el, this, source));
		});

		this.addSettingTab(new OneLineSettingTab(this.app, this));

		this.addCommand({
			id: 'rebuild-index',
			name: t('command.rebuildIndex'),
			callback: () => {
				void this.rebuildIndex();
			},
		});

		this.registerEditorExtension(createTriggerExtension(this));
		this.registerEditorSuggest(new TriggerSuggest(this.app, this));
		this.registerEditorSuggest(new ColumnSuggest(this.app, this));

		this.addCommand({
			id: 'expand-trigger',
			name: t('command.expandTrigger'),
			editorCallback: (editor) => {
				expandTriggerBeforeCursor(editor, this.settings);
			},
		});

		this.indexer.start();
	}

	onunload(): void {
		this.indexer.dispose();
	}

	async loadSettings(): Promise<void> {
		const data: unknown = await this.loadData();
		const isFirstInstall = data === null || data === undefined;
		const settings = normalizeSettings(data);
		if (isFirstInstall) {
			this.settings = {
				...settings,
				profiles: [createStarterProfile()],
			};
			try {
				await this.saveData(this.settings);
			} catch {
				// Keep the starter profile in memory even if the first save fails.
			}
			new Notice(t('starter.added'));
			return;
		}
		this.settings = settings;
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	async updateSettings(settings: OneLineSettings): Promise<void> {
		this.settings = settings;
		await this.saveSettings();
		this.indexer.updateSettings(settings);
	}

	async rebuildIndex(): Promise<void> {
		new Notice(t('settings.rebuild.started'));
		await this.indexer.rebuild();
		new Notice(
			t('settings.rebuild.done', {
				count: this.indexer.getIndex().getRecordCount(),
			}),
		);
	}

	async openSource(path: string, line: number): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(path);
		if (!(file instanceof TFile)) {
			return;
		}
		const target = Math.max(0, line - 1);
		const leaf = this.app.workspace.getLeaf('tab');
		try {
			await leaf.openFile(file, { eState: { line: target } });
		} catch {
			return;
		}
		const view = leaf.view;
		if (!(view instanceof MarkdownView)) {
			return;
		}
		view.editor.setCursor({ line: target, ch: 0 });
		view.editor.scrollIntoView(
			{ from: { line: target, ch: 0 }, to: { line: target, ch: 0 } },
			true,
		);
	}
}
