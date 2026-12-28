import { Modal, Setting } from 'obsidian';
import type { App, ButtonComponent } from 'obsidian';
import { t } from '../i18n';
import { planSettingsImport } from '../settings-io';
import type {
	SettingsBackup,
	SettingsBackupIssue,
	SettingsImportMode,
	SettingsImportPlan,
} from '../settings-io';
import type { OneLineSettings } from '../types';

export interface SettingsImportModalOptions {
	backup: SettingsBackup;
	currentSettings: OneLineSettings;
	onImport: (plan: SettingsImportPlan) => void;
}

export class SettingsImportModal extends Modal {
	private readonly options: SettingsImportModalOptions;
	private mode: SettingsImportMode = 'merge';
	private plan: SettingsImportPlan | null = null;
	private summaryEl: HTMLElement | null = null;
	private issuesEl: HTMLElement | null = null;
	private importButton: ButtonComponent | null = null;

	constructor(app: App, options: SettingsImportModalOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		this.mode = 'merge';
		this.plan = null;
		this.summaryEl = null;
		this.issuesEl = null;
		this.importButton = null;
		this.titleEl.setText(t('settings.backup.importTitle'));

		const backup = this.options.backup;
		contentEl.createEl('p', {
			text: t('settings.backup.previewInfo', {
				date: formatBackupDate(backup.exportedAt),
				version: backup.pluginVersion || '—',
				profiles: backup.profileCount,
				columns: backup.columnCount,
			}),
		});

		new Setting(contentEl)
			.setName(t('settings.backup.importMode'))
			.setDesc(t('settings.backup.importModeDesc'))
			.addDropdown((dropdown) => {
				dropdown
					.addOption('merge', t('settings.backup.modeMerge'))
					.addOption('replace', t('settings.backup.modeReplace'))
					.setValue(this.mode)
					.onChange((value) => {
						if (value === 'merge' || value === 'replace') {
							this.mode = value;
							this.refreshPlan();
						}
					});
			});

		this.summaryEl = contentEl.createDiv();
		this.issuesEl = contentEl.createDiv();

		new Setting(contentEl)
			.addButton((button) => {
				button.setButtonText(t('modal.cancel')).onClick(() => this.close());
			})
			.addButton((button) => {
				this.importButton = button;
				button
					.setButtonText(t('settings.backup.importCta'))
					.setCta()
					.onClick(() => {
						const plan = this.plan;
						if (!plan || plan.errors.length > 0) {
							return;
						}
						this.options.onImport(plan);
						this.close();
					});
			});

		this.refreshPlan();
	}

	onClose(): void {
		this.contentEl.empty();
		this.summaryEl = null;
		this.issuesEl = null;
		this.importButton = null;
		this.plan = null;
	}

	private refreshPlan(): void {
		const plan = planSettingsImport(
			this.options.currentSettings,
			this.options.backup,
			this.mode,
		);
		this.plan = plan;
		this.importButton?.setButtonText(
			plan.mode === 'replace'
				? t('settings.backup.replaceCta')
				: t('settings.backup.importCta'),
		);
		this.importButton?.setDisabled(plan.errors.length > 0);
		this.renderSummary(plan);
		this.renderIssues(plan);
	}

	private renderSummary(plan: SettingsImportPlan): void {
		if (!this.summaryEl) {
			return;
		}
		this.summaryEl.empty();
		if (plan.mode === 'merge') {
			this.summaryEl.createDiv({
				text: t('settings.backup.planMerge', {
					added: plan.addedProfiles.length,
					skipped: plan.skippedProfiles.length,
				}),
			});
			if (plan.skippedProfiles.length > 0) {
				const tags = plan.skippedProfiles
					.map((profile) => {
						const tag = profile.tag.trim();
						return tag
							? `#${tag}`
							: t('settings.backup.unnamedProfile');
					})
					.join(', ');
				this.summaryEl.createDiv({
					text: t('settings.backup.skippedProfiles', { profiles: tags }),
				});
			}
			return;
		}
		const warning = this.summaryEl.createDiv({ cls: 'oneline-warning' });
		warning.createEl('p', {
			text: t('settings.backup.planReplace', {
				profiles: plan.settings.profiles.length,
			}),
		});
	}

	private renderIssues(plan: SettingsImportPlan): void {
		if (!this.issuesEl) {
			return;
		}
		this.issuesEl.empty();
		this.renderIssueList('modal.errors', plan.errors);
		this.renderIssueList('modal.warnings', plan.warnings);
	}

	private renderIssueList(
		titleKey: 'modal.errors' | 'modal.warnings',
		issues: readonly SettingsBackupIssue[],
	): void {
		if (!this.issuesEl || issues.length === 0) {
			return;
		}
		const box = this.issuesEl.createDiv({ cls: 'oneline-warning' });
		box.createEl('strong', { text: t(titleKey) });
		const list = box.createEl('ul');
		for (const issue of issues) {
			const message = t(issue.message.key, issue.message.params);
			const tag = issue.profileTag.trim();
			list.createEl('li', {
				text: tag ? `#${tag}: ${message}` : message,
			});
		}
	}
}

function formatBackupDate(value: string): string {
	if (value.length === 0) {
		return '—';
	}
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}
	return date.toLocaleString();
}
