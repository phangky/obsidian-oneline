import { Modal, Setting } from 'obsidian';
import type { App } from 'obsidian';
import {
	buildColumnPickerRows,
	columnPickerHeader,
} from '../common-columns';
import type { ColumnPickerRow } from '../common-columns';
import { t } from '../i18n';
import { parseHeader } from '../schema';
import type { ColumnAlignment } from '../types';

export interface CommonColumnsModalOptions {
	existingHeader: string;
	onConfirm: (header: string) => void;
}

const ALIGNMENTS: readonly ColumnAlignment[] = ['left', 'center', 'right'];

export class CommonColumnsModal extends Modal {
	private readonly options: CommonColumnsModalOptions;
	private rows: ColumnPickerRow[] = [];
	private listEl: HTMLElement | null = null;
	private errorEl: HTMLElement | null = null;

	constructor(app: App, options: CommonColumnsModalOptions) {
		super(app);
		this.options = options;
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		this.titleEl.setText(t('commonColumns.title'));
		contentEl.createEl('p', { text: t('commonColumns.pickDesc') });
		this.rows = buildColumnPickerRows(this.options.existingHeader);

		this.listEl = contentEl.createDiv({ cls: 'oneline-common-column-list' });
		for (const [rowIndex, row] of this.rows.entries()) {
			this.renderRow(rowIndex, row);
		}
		this.renderAddColumn(contentEl);

		new Setting(contentEl)
			.addButton((button) => {
				button.setButtonText(t('modal.cancel')).onClick(() => this.close());
			})
			.addButton((button) => {
				button
					.setButtonText(t('commonColumns.apply'))
					.setCta()
					.onClick(() => {
						this.options.onConfirm(columnPickerHeader(this.rows));
						this.close();
					});
			});
	}

	onClose(): void {
		this.contentEl.empty();
		this.rows = [];
		this.listEl = null;
		this.errorEl = null;
	}

	private renderRow(
		rowIndex: number,
		row: ColumnPickerRow,
	): HTMLElement {
		const list = this.listEl ?? this.contentEl;
		const rowEl = list.createDiv({ cls: 'oneline-common-column-row' });
		const label = rowEl.createEl('label', {
			cls: 'oneline-common-column-option',
		});
		const checkbox = label.createEl('input', {
			cls: 'oneline-column-toggle',
			type: 'checkbox',
		});
		checkbox.checked = row.checked;
		label.createSpan({ text: `${row.icon}${row.name}` });

		const modifiers = rowEl.createDiv({
			cls: 'oneline-column-modifiers',
		});
		const modifierInputs: HTMLInputElement[] = [];
		const modifierChips: HTMLElement[] = [];
		const setDisabled = (): void => {
			for (const input of modifierInputs) {
				input.disabled = !row.checked;
			}
			for (const chip of modifierChips) {
				chip.classList.toggle('is-disabled', !row.checked);
			}
		};

		const alignGroup = modifiers.createDiv({
			cls: 'oneline-align-group',
		});
		const alignChips: HTMLElement[] = [];
		for (const align of ALIGNMENTS) {
			const chip = alignGroup.createEl('label', {
				cls:
					row.align === align
						? 'oneline-modifier-chip is-selected'
						: 'oneline-modifier-chip',
			});
			const radio = chip.createEl('input', {
				cls: 'oneline-modifier-radio',
				type: 'radio',
				attr: {
					name: `oneline-align-${rowIndex}`,
					value: align,
				},
			});
			radio.checked = row.align === align;
			radio.disabled = !row.checked;
			radio.addEventListener('change', () => {
				if (!radio.checked) {
					return;
				}
				row.align = align;
				for (const candidate of alignChips) {
					candidate.classList.toggle('is-selected', candidate === chip);
				}
			});
			chip.createSpan({ text: `:${align}` });
			alignChips.push(chip);
			modifierChips.push(chip);
			modifierInputs.push(radio);
		}

		const sumChip = modifiers.createEl('label', {
			cls: row.summarize
				? 'oneline-modifier-chip oneline-modifier-sum is-selected'
				: 'oneline-modifier-chip oneline-modifier-sum',
		});
		const sumCheckbox = sumChip.createEl('input', {
			cls: 'oneline-modifier-sum-toggle',
			type: 'checkbox',
		});
		sumCheckbox.checked = row.summarize;
		sumCheckbox.disabled = !row.checked;
		sumCheckbox.addEventListener('change', () => {
			row.summarize = sumCheckbox.checked;
			sumChip.classList.toggle('is-selected', sumCheckbox.checked);
		});
		sumChip.createSpan({ text: ':sum' });
		modifierChips.push(sumChip);
		modifierInputs.push(sumCheckbox);

		checkbox.addEventListener('change', () => {
			row.checked = checkbox.checked;
			setDisabled();
		});
		setDisabled();
		return rowEl;
	}

	private renderAddColumn(containerEl: HTMLElement): void {
		const add = containerEl.createDiv({ cls: 'oneline-add-column' });
		add.createDiv({
			cls: 'oneline-add-column-label',
			text: t('commonColumns.addColumn'),
		});
		const controls = add.createDiv({
			cls: 'oneline-add-column-controls',
		});
		const input = controls.createEl('input', {
			cls: 'oneline-add-column-input',
			type: 'text',
			attr: { placeholder: t('commonColumns.addPlaceholder') },
		});
		const addButton = controls.createEl('button', {
			cls: 'oneline-add-column-button',
			text: t('commonColumns.addButton'),
			attr: { type: 'button' },
		});
		input.addEventListener('keydown', (event) => {
			if (event.key === 'Enter') {
				event.preventDefault();
				this.addColumnFromInput(input);
			}
		});
		addButton.addEventListener('click', () => {
			this.addColumnFromInput(input);
		});
		this.errorEl = add.createDiv({
			cls: 'oneline-error is-hidden',
		});
	}

	private addColumnFromInput(input: HTMLInputElement): void {
		const value = input.value.trim();
		if (value.length === 0) {
			this.showAddError(t('commonColumns.errorEmpty'));
			return;
		}
		if (/[|｜]/u.test(value)) {
			this.showAddError(t('commonColumns.errorSingle'));
			return;
		}
		const parsed = parseHeader(`#oneline-column | ${value}`);
		if (!parsed.schema) {
			const issue = parsed.issues[0];
			if (
				!issue ||
				issue.code === 'column-empty' ||
				issue.code === 'column-name'
			) {
				this.showAddError(t('commonColumns.errorEmpty'));
			} else {
				this.showAddError(t(issue.message.key, issue.message.params));
			}
			return;
		}
		const column = parsed.schema.columns[0];
		if (!column) {
			this.showAddError(t('commonColumns.errorEmpty'));
			return;
		}
		const key = column.name.toLowerCase();
		if (this.rows.some((row) => row.key === key)) {
			this.showAddError(
				t('commonColumns.errorDuplicate', { name: column.name }),
			);
			return;
		}
		const row: ColumnPickerRow = {
			key,
			icon: column.icon,
			name: column.name,
			align: column.align,
			summarize: column.summarize === true,
			checked: true,
		};
		const rowIndex = this.rows.length;
		this.rows.push(row);
		const rowEl = this.renderRow(rowIndex, row);
		if (typeof rowEl.scrollIntoView === 'function') {
			rowEl.scrollIntoView({ block: 'nearest' });
		}
		input.value = '';
		this.showAddError('');
		input.focus();
	}

	private showAddError(message: string): void {
		if (!this.errorEl) {
			return;
		}
		this.errorEl.setText(message);
		this.errorEl.toggleClass('is-hidden', message.length === 0);
	}
}
