import { Modal, Setting } from 'obsidian';
import type { App, TextAreaComponent, TextComponent } from 'obsidian';
import { MAX_TRIGGER_LENGTH } from '../constants';
import {
	buildProfileValue,
	createProfileId,
	generateSnippetFromHeader,
	stripRecordTag,
	validateProfile,
} from '../settings-model';
import { t } from '../i18n';
import type { Message, TagProfile } from '../types';
import { CommonColumnsModal } from './common-columns-modal';

export interface ProfileModalOptions {
	profile?: TagProfile;
	profiles: readonly TagProfile[];
	prefix: string;
	onSave: (profile: TagProfile) => void;
}

export class ProfileModal extends Modal {
	private readonly options: ProfileModalOptions;
	private profileId = '';
	private tagValue = '';
	private headerValue = '';
	private triggerValue = '';
	private snippetValue = '';
	private tagComponent: TextComponent | null = null;
	private headerComponent: TextAreaComponent | null = null;
	private snippetComponent: TextAreaComponent | null = null;
	private messagesEl: HTMLElement | null = null;
	private warningsAccepted = false;

	constructor(app: App, options: ProfileModalOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		const profile = this.options.profile;
		this.profileId = profile?.id ?? createProfileId();
		this.tagValue = profile?.tag ?? '';
		this.headerValue = stripRecordTag(profile?.header ?? '');
		this.triggerValue = profile?.trigger ?? '';
		this.snippetValue = stripRecordTag(profile?.snippet ?? '');
		this.warningsAccepted = false;
		this.titleEl.setText(
			profile ? t('modal.editProfile') : t('modal.addProfile'),
		);

		new Setting(contentEl)
			.setName(t('modal.tag'))
			.setDesc(t('modal.tagDesc'))
			.addText((text) => {
				this.tagComponent = text;
				text.setValue(this.tagValue);
				text.inputEl.placeholder = t('modal.tagPlaceholder');
				text.onChange((value) => {
					this.tagValue = value;
					this.resetMessages();
				});
			});

		const headerSetting = new Setting(contentEl)
			.setName(t('modal.header'))
			.setDesc(t('modal.headerDesc'))
			.addTextArea((text) => {
				this.headerComponent = text;
				text.setValue(this.headerValue);
				text.inputEl.rows = 4;
				text.inputEl.placeholder = t('modal.headerPlaceholder');
				text.onChange((value) => {
					this.headerValue = value;
					this.resetMessages();
				});
			});
		headerSetting.settingEl.addClass('oneline-profile-header-setting');
		headerSetting.controlEl.addClass('oneline-profile-header-control');
		const headerActions = headerSetting.controlEl.createDiv({
			cls: 'oneline-header-actions',
		});
		const chooseColumns = headerActions.createEl('button', {
			cls: 'oneline-column-picker-button',
			text: t('commonColumns.button'),
			attr: { type: 'button' },
		});
		chooseColumns.addEventListener('click', () => {
			this.openCommonColumnsModal();
		});

		const hints = headerSetting.descEl.createDiv({
			cls: 'oneline-header-hints',
		});
		hints.createDiv({
			cls: 'oneline-header-hints-title',
			text: t('modal.headerHints.heading'),
		});
		const hintList = hints.createEl('ul');
		hintList.createEl('li', { text: t('modal.headerHints.format') });
		hintList.createEl('li', { text: t('modal.headerHints.names') });
		hintList.createEl('li', { text: t('modal.headerHints.modifiers') });
		hintList.createEl('li', { text: t('modal.headerHints.tag') });

		new Setting(contentEl)
			.setName(t('modal.trigger'))
			.setDesc(t('modal.triggerDesc'))
			.addText((text) => {
				text.setValue(this.triggerValue);
				text.inputEl.maxLength = MAX_TRIGGER_LENGTH;
				text.onChange((value) => {
					this.triggerValue = value;
					this.resetMessages();
				});
			});

		new Setting(contentEl)
			.setName(t('modal.snippet'))
			.setDesc(t('modal.snippetDesc'))
			.addTextArea((text) => {
				this.snippetComponent = text;
				text.setValue(this.snippetValue);
				text.inputEl.rows = 5;
				text.inputEl.placeholder = t('modal.snippetPlaceholder');
				text.onChange((value) => {
					this.snippetValue = value;
					this.resetMessages();
				});
			});

		new Setting(contentEl)
			.setName(t('modal.generate'))
			.setDesc(t('modal.generateDesc'))
			.addButton((button) => {
				button.setButtonText(t('modal.generateButton')).onClick(() => {
					const fullHeader = buildProfileValue(
						this.tagValue,
						this.headerValue,
					);
					const generated = generateSnippetFromHeader(fullHeader);
					if (generated === null) {
						this.showMessages([{ key: 'modal.generateError' }], true);
						return;
					}
					const fields = stripRecordTag(generated);
					this.snippetValue = fields;
					this.snippetComponent?.setValue(fields);
					this.resetMessages();
				});
			});

		this.messagesEl = contentEl.createDiv();

		new Setting(contentEl)
			.addButton((button) => {
				button.setButtonText(t('modal.cancel')).onClick(() => this.close());
			})
			.addButton((button) => {
				button
					.setButtonText(t('modal.save'))
					.setCta()
					.onClick(() => this.save());
			});

		this.tagComponent?.inputEl.focus();
	}

	onClose(): void {
		this.contentEl.empty();
		this.tagComponent = null;
		this.headerComponent = null;
		this.snippetComponent = null;
		this.messagesEl = null;
	}

	private openCommonColumnsModal(): void {
		new CommonColumnsModal(this.app, {
			existingHeader: this.headerValue,
			onConfirm: (header) => {
				if (header === this.headerValue) {
					return;
				}
				this.headerValue = header;
				this.headerComponent?.setValue(header);
				this.resetMessages();
			},
		}).open();
	}

	private save(): void {
		const tag = this.tagValue.trim();
		const header = buildProfileValue(tag, this.headerValue);
		const snippet = buildProfileValue(tag, this.snippetValue);
		const profile: TagProfile = {
			id: this.profileId,
			tag,
			header,
			trigger: this.triggerValue.trim() || undefined,
			snippet: snippet.length > 0 ? snippet : undefined,
		};
		const result = validateProfile(
			profile,
			this.options.profiles,
			this.options.prefix,
		);
		if (result.errors.length > 0) {
			this.warningsAccepted = false;
			this.showMessages(result.errors, true);
			return;
		}
		if (result.warnings.length > 0 && !this.warningsAccepted) {
			this.warningsAccepted = true;
			this.showMessages(result.warnings, false);
			return;
		}
		this.options.onSave(profile);
		this.close();
	}

	private resetMessages(): void {
		this.warningsAccepted = false;
		if (!this.messagesEl) {
			return;
		}
		this.messagesEl.empty();
		this.messagesEl.removeClass('oneline-warning');
	}

	private showMessages(messages: Message[], isError: boolean): void {
		if (!this.messagesEl) {
			return;
		}
		this.messagesEl.empty();
		if (messages.length === 0) {
			this.messagesEl.removeClass('oneline-warning');
			return;
		}
		this.messagesEl.addClass('oneline-warning');
		this.messagesEl.createEl('strong', {
			text: t(isError ? 'modal.errors' : 'modal.warnings'),
		});
		const list = this.messagesEl.createEl('ul');
		for (const message of messages) {
			list.createEl('li', {
				text: t(message.key, message.params),
			});
		}
	}
}

export class ConfirmDeleteModal extends Modal {
	constructor(
		app: App,
		private readonly label: string,
		private readonly onConfirm: () => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.titleEl.setText(t('modal.deleteProfile'));
		this.contentEl.createEl('p', {
			text: t('modal.deleteConfirm', { label: this.label }),
		});
		new Setting(this.contentEl)
			.addButton((button) => {
				button.setButtonText(t('modal.cancel')).onClick(() => this.close());
			})
			.addButton((button) => {
				button.setButtonText(t('modal.delete')).setWarning().onClick(() => {
					this.onConfirm();
					this.close();
				});
			});
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
