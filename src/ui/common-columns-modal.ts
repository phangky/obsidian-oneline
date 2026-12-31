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

type ParsedColumnInput =
	| {
			ok: true;
			icon: string;
			name: string;
			align: ColumnAlignment;
			summarize: boolean;
	  }
	| { ok: false; error: string };

export class CommonColumnsModal extends Modal {
	private readonly options: CommonColumnsModalOptions;
	private rows: ColumnPickerRow[] = [];
	private listEl: HTMLElement | null = null;
	private errorEl: HTMLElement | null = null;
	private nameInputs: {
		row: ColumnPickerRow;
		input: HTMLInputElement;
		checkbox: HTMLInputElement;
	}[] = [];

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
						const valid = this.nameInputs.every(
							({ row, input, checkbox }) =>
								this.applyColumnLabel(row, input, checkbox),
						);
						if (!valid) {
							return;
						}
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
		this.nameInputs = [];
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
		const nameInput = rowEl.createEl('input', {
			cls: 'oneline-column-name-input',
			type: 'text',
		});
		nameInput.value = `${row.icon}${row.name}`;
		nameInput.size = Math.min(20, Math.max(10, nameInput.value.length + 1));
		nameInput.setAttr('aria-label', nameInput.value);
		checkbox.setAttr('aria-label', nameInput.value);
		nameInput.addEventListener('change', () => {
			this.applyColumnLabel(row, nameInput, checkbox);
		});
		nameInput.addEventListener('keydown', (event) => {
			if (event.key === 'Enter') {
				event.preventDefault();
				if (this.applyColumnLabel(row, nameInput, checkbox)) {
					nameInput.blur();
				}
			}
		});
		this.nameInputs.push({ row, input: nameInput, checkbox });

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
		const parsed = this.parseColumnInput(input.value.trim(), true);
		if (!parsed.ok) {
			this.showAddError(parsed.error);
			return;
		}
		const key = parsed.name.toLowerCase();
		if (this.rows.some((row) => row.key === key)) {
			this.showAddError(
				t('commonColumns.errorDuplicate', { name: parsed.name }),
			);
			return;
		}
		const row: ColumnPickerRow = {
			key,
			icon: parsed.icon,
			name: parsed.name,
			align: parsed.align,
			summarize: parsed.summarize,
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

	private applyColumnLabel(
		row: ColumnPickerRow,
		input: HTMLInputElement,
		checkbox: HTMLInputElement,
	): boolean {
		const parsed = this.parseColumnInput(input.value.trim(), false);
		if (!parsed.ok) {
			this.showAddError(parsed.error);
			input.focus();
			return false;
		}
		const key = parsed.name.toLowerCase();
		if (
			this.rows.some(
				(candidate) => candidate !== row && candidate.key === key,
			)
		) {
			this.showAddError(
				t('commonColumns.errorDuplicate', { name: parsed.name }),
			);
			input.focus();
			return false;
		}
		row.icon = parsed.icon;
		row.name = parsed.name;
		row.key = key;
		input.value = `${row.icon}${row.name}`;
		input.size = Math.min(20, Math.max(10, input.value.length + 1));
		input.setAttr('aria-label', input.value);
		checkbox.setAttr('aria-label', input.value);
		this.showAddError('');
		return true;
	}

	private parseColumnInput(
		value: string,
		allowModifiers: boolean,
	): ParsedColumnInput {
		if (value.length === 0) {
			return { ok: false, error: t('commonColumns.errorEmpty') };
		}
		if (/[|｜]/u.test(value)) {
			return { ok: false, error: t('commonColumns.errorSingle') };
		}
		if (!allowModifiers && /[:：]/u.test(value)) {
			return {
				ok: false,
				error: t('schema.columnChars', { name: value }),
			};
		}
		const parsed = parseHeader(`#oneline-column | ${value}`);
		if (!parsed.schema) {
			const issue = parsed.issues[0];
			if (
				!issue ||
				issue.code === 'column-empty' ||
				issue.code === 'column-name'
			) {
				return { ok: false, error: t('commonColumns.errorEmpty') };
			}
			return {
				ok: false,
				error: t(issue.message.key, issue.message.params),
			};
		}
		const column = parsed.schema.columns[0];
		if (!column) {
			return { ok: false, error: t('commonColumns.errorEmpty') };
		}
		return {
			ok: true,
			icon: column.icon,
			name: column.name,
			align: column.align,
			summarize: column.summarize === true,
		};
	}

	private showAddError(message: string): void {
		if (!this.errorEl) {
			return;
		}
		this.errorEl.setText(message);
		this.errorEl.toggleClass('is-hidden', message.length === 0);
	}
}
