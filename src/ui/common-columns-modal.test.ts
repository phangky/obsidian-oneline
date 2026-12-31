// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('../test-utils/obsidian-mock'));

import { installObsidianDom } from '../test-utils/dom';
import { CommonColumnsModal } from './common-columns-modal';

function openModal(existingHeader: string) {
	const onConfirm = vi.fn<(header: string) => void>();
	const modal = new CommonColumnsModal({} as never, {
		existingHeader,
		onConfirm,
	});
	modal.onOpen();
	return { modal, onConfirm };
}

function button(modal: CommonColumnsModal, text: string): HTMLButtonElement {
	const found = [...modal.contentEl.querySelectorAll('button')].find(
		(candidate) => candidate.textContent === text,
	);
	if (!found) {
		throw new Error(`button not found: ${text}`);
	}
	return found;
}

function rows(modal: CommonColumnsModal): HTMLElement[] {
	return [
		...modal.contentEl.querySelectorAll<HTMLElement>(
			'.oneline-common-column-row',
		),
	];
}

function rowCheckboxes(modal: CommonColumnsModal): HTMLInputElement[] {
	return [
		...modal.contentEl.querySelectorAll<HTMLInputElement>(
			'.oneline-column-toggle',
		),
	];
}

function rowByName(modal: CommonColumnsModal, label: string): HTMLElement {
	const found = rows(modal).find(
		(row) =>
			row.querySelector<HTMLInputElement>('.oneline-column-name-input')
				?.value === label,
	);
	if (!found) {
		throw new Error(`row not found: ${label}`);
	}
	return found;
}

function nameInput(row: HTMLElement): HTMLInputElement {
	const found = row.querySelector<HTMLInputElement>(
		'.oneline-column-name-input',
	);
	if (!found) {
		throw new Error('column name input not found');
	}
	return found;
}

function alignRadio(row: HTMLElement, value: string): HTMLInputElement {
	const found = [
		...row.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
	].find((input) => input.value === value);
	if (!found) {
		throw new Error(`alignment not found: ${value}`);
	}
	return found;
}

function sumToggle(row: HTMLElement): HTMLInputElement {
	const found = row.querySelector<HTMLInputElement>(
		'.oneline-modifier-sum-toggle',
	);
	if (!found) {
		throw new Error('sum toggle not found');
	}
	return found;
}

function toggle(checkbox: HTMLInputElement, checked: boolean): void {
	checkbox.checked = checked;
	checkbox.dispatchEvent(new Event('change', { bubbles: true }));
}

function addInput(modal: CommonColumnsModal): HTMLInputElement {
	const found = modal.contentEl.querySelector<HTMLInputElement>(
		'.oneline-add-column-input',
	);
	if (!found) {
		throw new Error('add column input not found');
	}
	return found;
}

function addError(modal: CommonColumnsModal): HTMLElement {
	const found = modal.contentEl.querySelector<HTMLElement>(
		'.oneline-add-column .oneline-error',
	);
	if (!found) {
		throw new Error('add column error not found');
	}
	return found;
}

function addColumn(modal: CommonColumnsModal, value: string): void {
	addInput(modal).value = value;
	button(modal, 'Add').click();
}

function select(radio: HTMLInputElement): void {
	radio.checked = true;
	radio.dispatchEvent(new Event('change', { bubbles: true }));
}

beforeEach(() => {
	installObsidianDom();
	document.body.empty();
});

describe('CommonColumnsModal', () => {
	it('shows current columns, missing columns, and disabled modifiers for unchecked rows', () => {
		const { modal } = openModal('🥟Dish | 📅Date | 💰Price:right:sum');
		const boxes = rowCheckboxes(modal);
		expect(boxes).toHaveLength(8);
		expect(boxes.map((checkbox) => checkbox.checked)).toEqual([
			true,
			true,
			true,
			false,
			false,
			false,
			false,
			false,
		]);
		expect(boxes.every((checkbox) => !checkbox.disabled)).toBe(true);

		const price = rowByName(modal, '💰Price');
		expect(alignRadio(price, 'right').checked).toBe(true);
		expect(sumToggle(price).checked).toBe(true);

		const activity = rowByName(modal, '🎪Activity');
		expect(
			[
				...activity.querySelectorAll<HTMLInputElement>(
					'input[type="radio"], input.oneline-modifier-sum-toggle',
				),
			].every((input) => input.disabled),
		).toBe(true);
	});

	it('removes unchecked current columns and appends checked common ones', () => {
		const { modal, onConfirm } = openModal(
			'🥟Dish | 📅Date | 💰Price:right:sum',
		);
		toggle(rowCheckboxes(modal)[0]!, false);
		toggle(rowCheckboxes(modal)[1]!, false);
		toggle(rowCheckboxes(modal)[4]!, true);
		toggle(rowCheckboxes(modal)[6]!, true);

		button(modal, 'Apply').click();
		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(onConfirm.mock.calls[0]?.[0]).toBe(
			'💰Price:right:sum | 🔖Category | 👤Person',
		);
	});

	it('edits alignment and sum modifiers and canonicalizes output', () => {
		const { modal, onConfirm } = openModal(
			'📅Date | 💰Price:right:sum | 🥟Dish',
		);
		const date = rowByName(modal, '📅Date');
		select(alignRadio(date, 'right'));
		toggle(sumToggle(date), true);

		const price = rowByName(modal, '💰Price');
		select(alignRadio(price, 'center'));
		toggle(sumToggle(price), false);

		const dish = rowByName(modal, '🥟Dish');
		toggle(sumToggle(dish), true);

		button(modal, 'Apply').click();
		expect(onConfirm.mock.calls[0]?.[0]).toBe(
			'📅Date:right:sum | 💰Price:center | 🥟Dish:sum',
		);
	});

	it('enables modifiers when a missing column is checked', () => {
		const { modal, onConfirm } = openModal('');
		const price = rowByName(modal, '💰Price');
		const checkbox = price.querySelector<HTMLInputElement>(
			'.oneline-column-toggle',
		);
		if (!checkbox) {
			throw new Error('row checkbox not found');
		}
		expect(sumToggle(price).disabled).toBe(true);
		toggle(checkbox, true);
		expect(sumToggle(price).disabled).toBe(false);
		expect(alignRadio(price, 'center').disabled).toBe(false);
		select(alignRadio(price, 'center'));
		toggle(sumToggle(price), false);

		button(modal, 'Apply').click();
		expect(onConfirm.mock.calls[0]?.[0]).toBe('💰Price:center');
	});

	it('adds a custom column with modifiers and clears the input', () => {
		const { modal, onConfirm } = openModal('');
		addColumn(modal, '🍜Dish:center:sum');
		const dish = rowByName(modal, '🍜Dish');
		expect(
			dish.querySelector<HTMLInputElement>('.oneline-column-toggle')?.checked,
		).toBe(true);
		expect(alignRadio(dish, 'center').checked).toBe(true);
		expect(sumToggle(dish).checked).toBe(true);
		expect(addInput(modal).value).toBe('');

		button(modal, 'Apply').click();
		expect(onConfirm.mock.calls[0]?.[0]).toBe('🍜Dish:center:sum');
	});

	it('adds a custom column with Enter and allows editing modifiers', () => {
		const { modal, onConfirm } = openModal('📍Place');
		const input = addInput(modal);
		input.value = '交通';
		input.dispatchEvent(
			new KeyboardEvent('keydown', {
				key: 'Enter',
				bubbles: true,
				cancelable: true,
			}),
		);
		const custom = rowByName(modal, '交通');
		select(alignRadio(custom, 'right'));
		toggle(sumToggle(custom), true);

		button(modal, 'Apply').click();
		expect(onConfirm.mock.calls[0]?.[0]).toBe('📍Place | 交通:right:sum');
	});

	it('rejects empty, duplicate, multi-column, and invalid names', () => {
		const { modal } = openModal('');
		const initialRows = rows(modal).length;

		addColumn(modal, '');
		expect(addError(modal).textContent).toBe('Enter a column name.');
		expect(addError(modal).classList.contains('is-hidden')).toBe(false);

		addColumn(modal, '📅Date');
		expect(addError(modal).textContent).toBe(
			'Column "Date" already exists.',
		);
		expect(rows(modal)).toHaveLength(initialRows);

		addColumn(modal, '🍜Dish Name');
		expect(addError(modal).textContent).toContain('contains a space');
		expect(rows(modal)).toHaveLength(initialRows);

		addColumn(modal, '🍜Dish | 📍Place');
		expect(addError(modal).textContent).toBe('Add one column at a time.');
		expect(rows(modal)).toHaveLength(initialRows);
	});

	it('renames a column inline while preserving modifiers', () => {
		const { modal, onConfirm } = openModal('📅Date | 💰Price:right:sum');
		const date = rowByName(modal, '📅Date');
		const input = nameInput(date);
		const checkbox = date.querySelector<HTMLInputElement>(
			'.oneline-column-toggle',
		);
		input.value = '📆Day';
		input.dispatchEvent(new Event('change', { bubbles: true }));
		expect(rowByName(modal, '📆Day')).toBe(date);
		expect(checkbox?.getAttribute('aria-label')).toBe('📆Day');

		button(modal, 'Apply').click();
		expect(onConfirm.mock.calls[0]?.[0]).toBe(
			'📆Day | 💰Price:right:sum',
		);
	});

	it('rejects invalid or duplicate renames and blocks apply', () => {
		const { modal, onConfirm } = openModal('📅Date | 💰Price:right:sum');
		const input = nameInput(rowByName(modal, '📅Date'));

		input.value = '';
		button(modal, 'Apply').click();
		expect(onConfirm).not.toHaveBeenCalled();
		expect(addError(modal).textContent).toBe('Enter a column name.');

		input.value = '💰Price';
		input.dispatchEvent(new Event('change', { bubbles: true }));
		expect(addError(modal).textContent).toBe(
			'Column "Price" already exists.',
		);
		button(modal, 'Apply').click();
		expect(onConfirm).not.toHaveBeenCalled();

		input.value = '📅Date:right';
		input.dispatchEvent(new Event('change', { bubbles: true }));
		expect(addError(modal).textContent).toContain('cannot contain');
		button(modal, 'Apply').click();
		expect(onConfirm).not.toHaveBeenCalled();
	});

	it('keeps current order when applying unchanged', () => {
		const { modal, onConfirm } = openModal('📍Place | 🥟Dish');
		button(modal, 'Apply').click();
		expect(onConfirm.mock.calls[0]?.[0]).toBe('📍Place | 🥟Dish');
	});

	it('allows clearing every column', () => {
		const { modal, onConfirm } = openModal('🥟Dish | 📍Place');
		for (const checkbox of rowCheckboxes(modal)) {
			toggle(checkbox, false);
		}
		button(modal, 'Apply').click();
		expect(onConfirm.mock.calls[0]?.[0]).toBe('');
	});
});
