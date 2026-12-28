import { App, Notice, PluginSettingTab, Setting } from 'obsidian';
import type { SettingDefinitionItem } from 'obsidian';
import type OneLinePlugin from './main';
import { buildSettingDefinitions } from './settings-definitions';
import { parseHeader } from './schema';
import {
	DEFAULT_SETTINGS,
	MAX_GROUP_LABEL_LENGTH,
	clampRowsPerPage,
	normalizeGroupLabel,
	isHeaderStyle,
	isScopeMode,
	isSourceColumn,
	isSourceLabel,
	isSourceStyle,
	isTitleStyle,
	isTotalStyle,
	rowsPerPageOptions,
	validatePrefix,
} from './settings-model';
import { firstGrapheme } from './text';
import { t } from './i18n';
import { renderTableTitle } from './title';
import {
	createSettingsBackup,
	parseSettingsBackup,
	serializeSettingsBackup,
	settingsBackupFileName,
} from './settings-io';
import type { SettingsImportPlan } from './settings-io';
import { FolderPickerModal } from './ui/folder-picker';
import { ConfirmDeleteModal, ProfileModal } from './ui/profile-modal';
import { SettingsImportModal } from './ui/settings-backup-modal';
import type {
	HeaderStyle,
	Message,
	OneLineQuery,
	OneLineSettings,
	ScopeMode,
	SourceColumn,
	SourceLabel,
	TagProfile,
	TagSchema,
	TitleStyle,
} from './types';

const SAVE_DEBOUNCE_MS = 500;

export class OneLineSettingTab extends PluginSettingTab {
	readonly plugin: OneLinePlugin;
	private saveTimer: number | null = null;
	private pending: OneLineSettings | null = null;
	private issueContainer: HTMLElement | null = null;
	private prefixErrorEl: HTMLElement | null = null;
	private titlePreviewEl: HTMLElement | null = null;
	private headerPreviewEl: HTMLElement | null = null;
	private indexStatusEl: HTMLElement | null = null;
	private rebuilding = false;

	constructor(app: App, plugin: OneLinePlugin) {
		super(app, plugin);
		this.plugin = plugin;
		const unsubscribe = plugin.indexer.onChange(() => this.renderIndexStatus());
		plugin.register(() => {
			unsubscribe();
			this.clearTimers();
		});
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return buildSettingDefinitions(this);
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const next = { ...this.plugin.settings };
		switch (key) {
			case 'autoExpand':
			case 'hideCellIcons':
				if (typeof value !== 'boolean') {
					return;
				}
				next[key] = value;
				break;
			case 'titleStyle':
				if (!isTitleStyle(value)) {
					return;
				}
				next.titleStyle = value;
				break;
			case 'headerStyle':
				if (!isHeaderStyle(value)) {
					return;
				}
				next.headerStyle = value;
				break;
			case 'totalRowStyle':
				if (!isTotalStyle(value)) {
					return;
				}
				next.totalRowStyle = value;
				break;
			case 'sourceColumn':
				if (!isSourceColumn(value)) {
					return;
				}
				next.sourceColumn = value;
				break;
			case 'sourceLabel':
				if (!isSourceLabel(value)) {
					return;
				}
				next.sourceLabel = value;
				break;
			case 'sourceStyle':
				if (!isSourceStyle(value)) {
					return;
				}
				next.sourceStyle = value;
				break;
			case 'sourceHeader':
				if (typeof value !== 'string') {
					return;
				}
				next.sourceHeader = value;
				break;
			case 'groupEmptyLabel':
				if (typeof value !== 'string') {
					return;
				}
				next.groupEmptyLabel = normalizeGroupLabel(value, '');
				break;
			case 'groupRepeatLabel':
				if (typeof value !== 'string') {
					return;
				}
				next.groupRepeatLabel = normalizeGroupLabel(
					value,
					DEFAULT_SETTINGS.groupRepeatLabel,
				);
				break;
			case 'prefix': {
				if (typeof value !== 'string') {
					return;
				}
				const candidate = firstGrapheme(value.trim());
				if (validatePrefix(candidate, next.profiles)) {
					return;
				}
				next.prefix = candidate;
				break;
			}
			case 'scanMode':
				if (!isScopeMode(value)) {
					return;
				}
				next.scanMode = value;
				break;
			case 'rowsPerPage': {
				const parsed =
					typeof value === 'number'
						? value
						: Number.parseInt(String(value), 10);
				if (!Number.isFinite(parsed)) {
					return;
				}
				next.rowsPerPage = clampRowsPerPage(parsed);
				break;
			}
			default:
				return;
		}
		await this.persist(next);
		if (
			key === 'titleStyle' ||
			key === 'headerStyle' ||
			key === 'totalRowStyle' ||
			key === 'sourceColumn' ||
			key === 'sourceLabel' ||
			key === 'scanMode'
		) {
			this.refreshAfterChange();
		}
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName(t('settings.profiles.heading'))
			.setHeading();
		this.renderProfileList(containerEl);

		new Setting(containerEl)
			.setName(t('settings.profiles.add'))
			.setDesc(t('settings.profiles.addDesc'))
			.addButton((button) => {
				button
					.setButtonText(t('settings.profiles.add'))
					.setCta()
					.onClick(() => {
						void this.openProfileModal(null);
					});
			});

		this.issueContainer = containerEl.createDiv();
		this.renderSchemaIssues(this.issueContainer);

		new Setting(containerEl)
			.setName(t('settings.backup.heading'))
			.setHeading();
		this.renderBackupSettings(containerEl);

		new Setting(containerEl)
			.setName(t('settings.display.heading'))
			.setHeading();

		new Setting(containerEl)
			.setName(t('settings.hideIcons.name'))
			.setDesc(t('settings.hideIcons.desc'))
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.hideCellIcons)
					.onChange((value) => {
						this.scheduleSave({ hideCellIcons: value });
					});
			});

		new Setting(containerEl)
			.setName(t('settings.title.name'))
			.setDesc(t('settings.title.desc'))
			.addDropdown((dropdown) => {
				dropdown
					.addOption('off', t('settings.title.off'))
					.addOption('chips', t('settings.title.chips'))
					.addOption('inline', t('settings.title.inline'))
					.addOption('two-line', t('settings.title.twoLine'))
					.setValue(this.plugin.settings.titleStyle)
					.onChange((value) => {
						if (!isTitleStyle(value)) {
							return;
						}
						this.scheduleSave({ titleStyle: value });
						this.renderTitlePreview(this.titlePreviewEl, value);
					});
			});
		this.titlePreviewEl = containerEl.createDiv({
			cls: 'oneline-title-preview',
		});
		this.renderTitlePreview(
			this.titlePreviewEl,
			this.plugin.settings.titleStyle,
		);

		new Setting(containerEl)
			.setName(t('settings.headerStyle.name'))
			.setDesc(t('settings.headerStyle.desc'))
			.addDropdown((dropdown) => {
				dropdown
					.addOption('continuous', t('settings.headerStyle.continuous'))
					.addOption('segmented', t('settings.headerStyle.segmented'))
					.addOption('minimal', t('settings.headerStyle.minimal'))
					.addOption('plain', t('settings.headerStyle.plain'))
					.setValue(this.plugin.settings.headerStyle)
					.onChange((value) => {
						if (!isHeaderStyle(value)) {
							return;
						}
						this.scheduleSave({ headerStyle: value });
						this.renderHeaderPreview(this.headerPreviewEl, value);
					});
			});
		this.headerPreviewEl = containerEl.createDiv({
			cls: 'oneline-header-preview',
		});
		this.renderHeaderPreview(
			this.headerPreviewEl,
			this.plugin.settings.headerStyle,
		);

		new Setting(containerEl)
			.setName(t('settings.rows.name'))
			.setDesc(t('settings.rows.desc'))
			.addDropdown((dropdown) => {
				const current = clampRowsPerPage(this.plugin.settings.rowsPerPage);
				for (const value of rowsPerPageOptions(current)) {
					dropdown.addOption(String(value), String(value));
				}
				dropdown.setValue(String(current)).onChange((value) => {
					const parsed = Number.parseInt(value, 10);
					const rowsPerPage = Number.isFinite(parsed)
						? clampRowsPerPage(parsed)
						: DEFAULT_SETTINGS.rowsPerPage;
					this.scheduleSave({ rowsPerPage });
				});
			});

		new Setting(containerEl)
			.setName(t('settings.totalStyle.name'))
			.setDesc(t('settings.totalStyle.desc'))
			.addDropdown((dropdown) => {
				dropdown
					.addOption('normal', t('settings.totalStyle.normal'))
					.addOption('bold', t('settings.totalStyle.bold'))
					.setValue(this.plugin.settings.totalRowStyle)
					.onChange((value) => {
						if (!isTotalStyle(value)) {
							return;
						}
						this.scheduleSave({ totalRowStyle: value });
					});
			});

		new Setting(containerEl)
			.setName(t('settings.grouping.heading'))
			.setHeading();
		new Setting(containerEl)
			.setName(t('settings.groupEmptyLabel.name'))
			.setDesc(t('settings.groupEmptyLabel.desc'))
			.addText((text) => {
				text.setPlaceholder(t('table.emptyGroupDefault'));
				text.setValue(this.plugin.settings.groupEmptyLabel);
				text.inputEl.maxLength = MAX_GROUP_LABEL_LENGTH;
				text.onChange((value) => {
					this.scheduleSave({
						groupEmptyLabel: normalizeGroupLabel(value, ''),
					});
				});
			});
		new Setting(containerEl)
			.setName(t('settings.groupRepeatLabel.name'))
			.setDesc(t('settings.groupRepeatLabel.desc'))
			.addText((text) => {
				text.setPlaceholder('.');
				text.setValue(this.plugin.settings.groupRepeatLabel);
				text.inputEl.maxLength = MAX_GROUP_LABEL_LENGTH;
				text.onChange((value) => {
					this.scheduleSave({
						groupRepeatLabel: normalizeGroupLabel(
							value,
							DEFAULT_SETTINGS.groupRepeatLabel,
						),
					});
				});
			});

		this.renderSourceSettings(containerEl);

		new Setting(containerEl)
			.setName(t('settings.triggers.heading'))
			.setHeading();

		new Setting(containerEl)
			.setName(t('settings.prefix.name'))
			.setDesc(t('settings.prefix.desc'))
			.addText((text) => {
				text.setValue(this.plugin.settings.prefix);
				text.inputEl.addEventListener('focus', () => text.inputEl.select());
				text.onChange((value) => {
					const candidate = firstGrapheme(value.trim());
					if (candidate !== value) {
						text.setValue(candidate);
					}
					const error = validatePrefix(
						candidate,
						this.plugin.settings.profiles,
					);
					this.setPrefixError(error);
					if (error === null) {
						this.scheduleSave({ prefix: candidate });
					}
				});
			});
		this.prefixErrorEl = containerEl.createDiv({
			cls: 'oneline-error is-hidden',
		});
		this.setPrefixError(
			validatePrefix(
				this.plugin.settings.prefix,
				this.plugin.settings.profiles,
			),
		);

		new Setting(containerEl)
			.setName(t('settings.autoExpand.name'))
			.setDesc(t('settings.autoExpand.desc'))
			.addToggle((toggle) => {
				toggle.setValue(this.plugin.settings.autoExpand).onChange((value) => {
					this.scheduleSave({ autoExpand: value });
				});
			});

		new Setting(containerEl)
			.setName(t('settings.scanning.heading'))
			.setHeading();

		new Setting(containerEl)
			.setName(t('settings.scope.name'))
			.setDesc(t('settings.scope.desc'))
			.addDropdown((dropdown) => {
				dropdown
					.addOption('all', t('settings.scope.all'))
					.addOption('include', t('settings.scope.include'))
					.addOption('exclude', t('settings.scope.exclude'))
					.setValue(this.plugin.settings.scanMode)
					.onChange((value) => {
						if (!isScopeMode(value)) {
							return;
						}
						void this.setScopeMode(value);
					});
			});

		if (this.plugin.settings.scanMode !== 'all') {
			this.renderFolderSettings(containerEl);
		}

		this.renderRebuildSettings(containerEl, false);
	}

	profileSummary(profile: TagProfile): string {
		const header = profile.header.trim();
		const parsed = header.length > 0 ? parseHeader(profile.header) : null;
		const summary =
			header.length === 0
				? t('settings.profiles.noHeader')
				: parsed?.schema
					? t('settings.profiles.columns', {
							count: parsed.schema.columns.length,
						})
					: t('settings.profiles.invalidHeader');
		const trigger = profile.trigger
			? `${this.plugin.settings.prefix}${profile.trigger}`
			: t('settings.profiles.noTrigger');
		return `${trigger} · ${summary}`;
	}

	openProfile(profile: TagProfile | null): void {
		void this.openProfileModal(profile);
	}

	deleteProfile(index: number): void {
		const profile = this.plugin.settings.profiles[index];
		if (profile) {
			void this.removeProfile(profile);
		}
	}

	renderBackupSettings(containerEl: HTMLElement): void {
		new Setting(containerEl)
			.setName(t('settings.backup.export.name'))
			.setDesc(t('settings.backup.export.desc'))
			.addButton((button) => {
				button
					.setButtonText(t('settings.backup.export.button'))
					.onClick(() => {
						void this.exportSettings();
					});
			});
		new Setting(containerEl)
			.setName(t('settings.backup.import.name'))
			.setDesc(t('settings.backup.import.desc'))
			.addButton((button) => {
				button
					.setButtonText(t('settings.backup.import.button'))
					.onClick(() => {
						this.chooseSettingsBackup();
					});
			});
	}

	async exportSettings(): Promise<void> {
		try {
			await this.flushSave();
			const backup = createSettingsBackup(
				this.plugin.settings,
				this.plugin.manifest?.version ?? '',
			);
			downloadTextFile(
				settingsBackupFileName(),
				serializeSettingsBackup(backup),
			);
			new Notice(t('settings.backup.exported'));
		} catch {
			new Notice(t('settings.backup.exportFailed'));
		}
	}

	chooseSettingsBackup(): void {
		const doc = this.containerEl.ownerDocument;
		const input = doc.body.createEl('input', {
			cls: 'oneline-file-input',
			type: 'file',
			attr: { accept: '.json,application/json' },
		});
		const cleanup = (): void => input.remove();
		input.addEventListener(
			'change',
			() => {
				const file = input.files?.[0];
				cleanup();
				if (!file) {
					return;
				}
				void readFileText(file)
					.then((text) => this.importSettingsFromText(text))
					.catch(() => {
						new Notice(t('settings.backup.importFailed'));
					});
			},
			{ once: true },
		);
		input.addEventListener('cancel', cleanup, { once: true });
		input.click();
	}

	async importSettingsFromText(text: string): Promise<void> {
		await this.flushSave();
		const parsed = parseSettingsBackup(text);
		if (!parsed.ok) {
			new Notice(t(parsed.error.key, parsed.error.params));
			return;
		}
		new SettingsImportModal(this.app, {
			backup: parsed.backup,
			currentSettings: this.plugin.settings,
			onImport: (plan) => {
				void this.applySettingsImport(plan);
			},
		}).open();
	}

	private async applySettingsImport(plan: SettingsImportPlan): Promise<void> {
		await this.flushSave();
		const saved = await this.persist(plan.settings);
		if (!saved) {
			new Notice(t('settings.backup.importFailed'));
			return;
		}
		new Notice(
			plan.mode === 'merge'
				? t('settings.backup.importedMerge', {
						added: plan.addedProfiles.length,
						skipped: plan.skippedProfiles.length,
					})
				: t('settings.backup.importedReplace', {
						profiles: plan.settings.profiles.length,
					}),
		);
		this.refreshAfterChange();
	}

	renderFolderSettings(containerEl: HTMLElement): void {
		new Setting(containerEl)
			.setName(t('settings.scope.folders'))
			.setDesc(t('settings.scope.help'))
			.addButton((button) => {
				button
					.setButtonText(t('settings.scope.addFolder'))
					.onClick(() => {
						this.openFolderPicker();
					});
			});
		this.renderFolderList(containerEl);
		if (
			this.plugin.settings.scanMode === 'include' &&
			this.plugin.settings.scopeFolders.length === 0
		) {
			containerEl.createDiv({
				cls: 'oneline-error',
				text: t('settings.scope.emptyInclude'),
			});
		}
	}

	renderRebuildSettings(containerEl: HTMLElement, clear: boolean): void {
		if (clear) {
			containerEl.empty();
		}
		new Setting(containerEl)
			.setName(t('settings.rebuild.name'))
			.setDesc(t('settings.rebuild.desc'))
			.addButton((button) => {
				button.setButtonText(t('settings.rebuild.button')).onClick(async () => {
					if (this.rebuilding) {
						return;
					}
					this.rebuilding = true;
					button.setDisabled(true);
					button.setButtonText(t('settings.rebuild.running'));
					new Notice(t('settings.rebuild.started'));
					try {
						await this.rebuild();
						new Notice(
							t('settings.rebuild.done', {
								count: this.plugin.indexer.getIndex().getRecordCount(),
							}),
						);
					} catch {
						new Notice(t('settings.rebuild.failed'));
					} finally {
						this.rebuilding = false;
						button.setDisabled(false);
						button.setButtonText(t('settings.rebuild.button'));
						this.renderIndexStatus();
					}
				});
			});
		this.indexStatusEl = containerEl.createDiv({
			cls: 'oneline-index-status',
		});
		this.renderIndexStatus();
	}

	private renderIndexStatus(): void {
		const element = this.indexStatusEl;
		if (!element) {
			return;
		}
		const status = this.plugin.indexer.getStatus();
		const count = this.plugin.indexer.getIndex().getRecordCount();
		element.setText(
			t(
				status === 'building'
					? 'settings.index.building'
					: 'settings.index.ready',
				{ count },
			),
		);
	}

	hide(): void {
		void this.flushSave();
	}

	private renderProfileList(containerEl: HTMLElement): void {
		const profiles = this.plugin.settings.profiles;
		if (profiles.length === 0) {
			containerEl.createDiv({
				cls: 'oneline-empty',
				text: t('settings.profiles.empty'),
			});
			return;
		}

		for (const profile of profiles) {
			const header = profile.header.trim();
			const setting = new Setting(containerEl)
				.setName(`#${profile.tag}`)
				.setDesc(this.profileSummary(profile))
				.addButton((button) => {
					button.setButtonText(t('settings.profiles.edit')).onClick(() => {
						void this.openProfileModal(profile);
					});
				})
				.addButton((button) => {
					button
						.setButtonText(t('settings.profiles.delete'))
						.setWarning()
						.onClick(() => {
							void this.confirmDelete(profile);
						});
				});
			if (header.length > 0) {
				setting.descEl.createEl('code', {
					cls: 'oneline-profile-header',
					text: profile.header,
				});
			}
		}
	}

	private async openProfileModal(profile: TagProfile | null): Promise<void> {
		await this.flushSave();
		new ProfileModal(this.app, {
			profile: profile ?? undefined,
			profiles: this.plugin.settings.profiles,
			prefix: this.plugin.settings.prefix,
			onSave: (next) => {
				void this.saveProfile(next);
			},
		}).open();
	}

	private async saveProfile(next: TagProfile): Promise<void> {
		await this.flushSave();
		const profiles = [...this.plugin.settings.profiles];
		const index = profiles.findIndex((profile) => profile.id === next.id);
		if (index >= 0) {
			profiles[index] = next;
		} else {
			profiles.push(next);
		}
		await this.persist({ ...this.plugin.settings, profiles });
		this.refreshAfterChange();
	}

	private async confirmDelete(profile: TagProfile): Promise<void> {
		await this.flushSave();
		new ConfirmDeleteModal(this.app, `#${profile.tag}`, () => {
			void this.removeProfile(profile);
		}).open();
	}

	private async removeProfile(profile: TagProfile): Promise<void> {
		await this.flushSave();
		const profiles = this.plugin.settings.profiles.filter(
			(candidate) => candidate.id !== profile.id,
		);
		await this.persist({ ...this.plugin.settings, profiles });
		this.refreshAfterChange();
	}

	private async rebuild(): Promise<void> {
		await this.flushSave();
		const task = this.plugin.indexer.rebuild();
		this.renderIndexStatus();
		await task;
		this.refreshIssues();
		this.renderIndexStatus();
	}

	private scheduleSave(patch: Partial<OneLineSettings>): void {
		this.pending = { ...(this.pending ?? this.plugin.settings), ...patch };
		if (this.saveTimer !== null) {
			window.clearTimeout(this.saveTimer);
		}
		this.saveTimer = window.setTimeout(() => {
			this.saveTimer = null;
			void this.flushSave();
		}, SAVE_DEBOUNCE_MS);
	}

	private async flushSave(): Promise<void> {
		if (this.saveTimer !== null) {
			window.clearTimeout(this.saveTimer);
			this.saveTimer = null;
		}
		const next = this.pending;
		this.pending = null;
		if (!next) {
			return;
		}
		await this.persist(next);
	}

	private async persist(settings: OneLineSettings): Promise<boolean> {
		let saved = true;
		try {
			await this.plugin.updateSettings(settings);
		} catch {
			saved = false;
		}
		this.refreshIssues();
		return saved;
	}

	private refreshAfterChange(): void {
		const update = (this as unknown as { update?: () => void }).update;
		if (typeof update === 'function') {
			update.call(this);
		} else {
			this.display();
		}
	}

	private clearTimers(): void {
		if (this.saveTimer !== null) {
			window.clearTimeout(this.saveTimer);
			this.saveTimer = null;
		}
		this.pending = null;
	}

	private refreshIssues(): void {
		if (this.issueContainer) {
			this.renderSchemaIssues(this.issueContainer);
		}
	}

	private setPrefixError(message: Message | null): void {
		if (!this.prefixErrorEl) {
			return;
		}
		this.prefixErrorEl.setText(
			message ? t(message.key, message.params) : '',
		);
		this.prefixErrorEl.toggleClass('is-hidden', message === null);
	}

	renderTitlePreview(preview: HTMLElement | null, style: TitleStyle): void {
		if (!preview) {
			return;
		}
		preview.empty();
		if (style === 'off') {
			preview.createDiv({
				cls: 'oneline-empty',
				text: t('settings.title.off'),
			});
			return;
		}
		const tag = t('settings.title.sampleTag');
		const placeLabel = t('settings.title.samplePlaceLabel');
		const peopleLabel = t('settings.title.samplePeopleLabel');
		const schema: TagSchema = {
			tag,
			header: '',
			columns: [
				{ icon: '📍', name: placeLabel, index: 0, align: 'left' },
				{ icon: '👤', name: peopleLabel, index: 1, align: 'left' },
			],
		};
		const query: OneLineQuery = {
			tag,
			conditions: [
				{
					kind: 'column',
					value: t('settings.title.samplePlaceValue'),
					negated: false,
					columnIndex: 0,
					columnName: placeLabel,
				},
				{
					kind: 'column',
					value: t('settings.title.samplePeopleValue'),
					negated: false,
					columnIndex: 1,
					columnName: peopleLabel,
				},
			],
			perPage: 20,
			hiddenColumnIndexes: [],
			groupBy: null,
		};
		renderTableTitle(preview, query, schema, style);
	}

	renderHeaderPreview(preview: HTMLElement | null, style: HeaderStyle): void {
		if (!preview) {
			return;
		}
		preview.empty();
		const container = preview.createDiv({ cls: 'oneline-container' });
		const scroll = container.createDiv({ cls: 'oneline-scroll' });
		const table = scroll.createEl('table', {
			cls: `oneline-table oneline-table--${style}`,
		});
		const head = table.createEl('thead');
		const headRow = head.createEl('tr');
		headRow.createEl('th', {
			text: `🍜 ${t('settings.headerStyle.sampleDishLabel')}`,
		});
		headRow.createEl('th', {
			text: `📍 ${t('settings.headerStyle.samplePlaceLabel')}`,
		});
		const body = table.createEl('tbody');
		const row = body.createEl('tr');
		row.createEl('td', {
			text: t('settings.headerStyle.sampleDishValue'),
		});
		row.createEl('td', {
			text: t('settings.headerStyle.samplePlaceValue'),
		});
	}

	private async setScopeMode(mode: ScopeMode): Promise<void> {
		await this.flushSave();
		await this.persist({ ...this.plugin.settings, scanMode: mode });
		this.refreshAfterChange();
	}

	private renderSourceSettings(containerEl: HTMLElement): void {
		new Setting(containerEl)
			.setName(t('settings.source.heading'))
			.setHeading();

		new Setting(containerEl)
			.setName(t('settings.sourceColumn.name'))
			.setDesc(t('settings.sourceColumn.desc'))
			.addDropdown((dropdown) => {
				dropdown
					.addOption('hidden', t('settings.sourceColumn.hidden'))
					.addOption('first', t('settings.sourceColumn.first'))
					.addOption('last', t('settings.sourceColumn.last'))
					.setValue(this.plugin.settings.sourceColumn)
					.onChange((value) => {
						if (!isSourceColumn(value)) {
							return;
						}
						void this.setSourceColumn(value);
					});
			});

		if (this.plugin.settings.sourceColumn === 'hidden') {
			return;
		}

		new Setting(containerEl)
			.setName(t('settings.sourceHeader.name'))
			.setDesc(t('settings.sourceHeader.desc'))
			.addText((text) => {
				text.setValue(this.plugin.settings.sourceHeader);
				text.setPlaceholder(`🔗 ${t('table.source')}`);
				text.onChange((value) => {
					this.scheduleSave({ sourceHeader: value });
				});
			});

		new Setting(containerEl)
			.setName(t('settings.sourceLabel.name'))
			.setDesc(t('settings.sourceLabel.desc'))
			.addDropdown((dropdown) => {
				dropdown
					.addOption('title', t('settings.sourceLabel.title'))
					.addOption('icon', t('settings.sourceLabel.icon'))
					.setValue(this.plugin.settings.sourceLabel)
					.onChange((value) => {
						if (!isSourceLabel(value)) {
							return;
						}
						void this.setSourceLabel(value);
					});
			});

		if (this.plugin.settings.sourceLabel !== 'title') {
			return;
		}

		new Setting(containerEl)
			.setName(t('settings.sourceStyle.name'))
			.setDesc(t('settings.sourceStyle.desc'))
			.addDropdown((dropdown) => {
				dropdown
					.addOption('truncate', t('settings.sourceStyle.truncate'))
					.addOption('wrap', t('settings.sourceStyle.wrap'))
					.addOption('full', t('settings.sourceStyle.full'))
					.setValue(this.plugin.settings.sourceStyle)
					.onChange((value) => {
						if (!isSourceStyle(value)) {
							return;
						}
						this.scheduleSave({ sourceStyle: value });
					});
			});
	}

	private async setSourceColumn(value: SourceColumn): Promise<void> {
		await this.flushSave();
		await this.persist({ ...this.plugin.settings, sourceColumn: value });
		this.refreshAfterChange();
	}

	private async setSourceLabel(value: SourceLabel): Promise<void> {
		await this.flushSave();
		await this.persist({ ...this.plugin.settings, sourceLabel: value });
		this.refreshAfterChange();
	}

	private openFolderPicker(): void {
		const selected = new Set(
			this.plugin.settings.scopeFolders.map((folder) => folder.toLowerCase()),
		);
		new FolderPickerModal(this.app, selected, (path) => {
			void this.addFolder(path);
		}).open();
	}

	private async addFolder(path: string): Promise<void> {
		await this.flushSave();
		const folders = [...this.plugin.settings.scopeFolders];
		if (!folders.some((folder) => folder.toLowerCase() === path.toLowerCase())) {
			folders.push(path);
		}
		await this.persist({ ...this.plugin.settings, scopeFolders: folders });
		this.refreshAfterChange();
	}

	private async removeFolder(path: string): Promise<void> {
		await this.flushSave();
		const folders = this.plugin.settings.scopeFolders.filter(
			(folder) => folder.toLowerCase() !== path.toLowerCase(),
		);
		await this.persist({ ...this.plugin.settings, scopeFolders: folders });
		this.refreshAfterChange();
	}

	private renderFolderList(containerEl: HTMLElement): void {
		const folders = this.plugin.settings.scopeFolders;
		if (folders.length === 0) {
			return;
		}
		const list = containerEl.createDiv({ cls: 'oneline-folder-list' });
		for (const folder of folders) {
			const chip = list.createDiv({ cls: 'oneline-folder-chip' });
			chip.createSpan({ cls: 'oneline-folder-path', text: folder });
			const remove = chip.createEl('button', {
				cls: 'oneline-folder-remove',
				text: '×',
			});
			remove.setAttr('aria-label', t('settings.scope.removeFolder', { folder }));
			remove.addEventListener('click', () => {
				void this.removeFolder(folder);
			});
		}
	}

	renderSchemaIssues(containerEl: HTMLElement): void {
		containerEl.empty();
		const issues = this.plugin.indexer.getSchemaIssues();
		if (issues.length === 0) {
			return;
		}
		const box = containerEl.createDiv({ cls: 'oneline-warning' });
		box.createEl('strong', { text: t('settings.issues') });
		const list = box.createEl('ul');
		for (const issue of issues.slice(0, 10)) {
			list.createEl('li', {
				text: t(issue.message.key, issue.message.params),
			});
		}
		if (issues.length > 10) {
			list.createEl('li', {
				text: t('table.more', { count: issues.length - 10 }),
			});
		}
	}
}

function readFileText(file: Blob): Promise<string> {
	if (typeof file.text === 'function') {
		return file.text();
	}
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			resolve(typeof reader.result === 'string' ? reader.result : '');
		};
		reader.onerror = () => {
			reject(reader.error ?? new Error('Failed to read file'));
		};
		reader.readAsText(file);
	});
}

function downloadTextFile(filename: string, content: string): void {
	const blob = new Blob([content], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const link = document.body.createEl('a', {
		attr: { href: url, download: filename },
	});
	link.hidden = true;
	link.click();
	link.remove();
	window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
