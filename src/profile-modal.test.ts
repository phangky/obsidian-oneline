// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import { Modal } from 'obsidian';
import { ConfirmDeleteModal, ProfileModal } from './ui/profile-modal';
import { CommonColumnsModal } from './ui/common-columns-modal';
import { MAX_TRIGGER_LENGTH } from './constants';
import { installObsidianDom } from './test-utils/dom';
import type { TagProfile } from './types';

const existing: TagProfile = {
	id: 'p1',
	tag: 'food',
	header: '#food | 🍜Dish | 📍Place',
	trigger: 'food',
	snippet: '#food | 🍜${cursor} | 📍',
};

function emptyOptions(profiles: TagProfile[] = []) {
	return {
		profiles,
		prefix: ';',
		onSave: vi.fn(),
	};
}

function openModal(profile?: TagProfile, profiles: TagProfile[] = []) {
	const options = emptyOptions(profiles);
	const modal = new ProfileModal({} as never, {
		...options,
		profile,
	});
	modal.onOpen();
	return { modal, options };
}

function setInput(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
	element.value = value;
	element.dispatchEvent(new Event('input', { bubbles: true }));
}

function button(modal: ProfileModal, text: string): HTMLButtonElement {
	const found = [...modal.contentEl.querySelectorAll('button')].find(
		(candidate) => candidate.textContent === text,
	);
	if (!found) {
		throw new Error(`button not found: ${text}`);
	}
	return found;
}

beforeEach(() => {
	installObsidianDom();
	document.body.empty();
});

describe('ProfileModal', () => {
	it('adds the tag to header and snippet on save', () => {
		const { modal, options } = openModal(undefined, []);
		const inputs = modal.contentEl.querySelectorAll('input');
		const textareas = modal.contentEl.querySelectorAll('textarea');
		setInput(inputs[0] as HTMLInputElement, 'food');
		setInput(textareas[0] as HTMLTextAreaElement, '🍜Dish | 📍Place');
		setInput(inputs[1] as HTMLInputElement, 'food');
		setInput(textareas[1] as HTMLTextAreaElement, '🍜${cursor} | 📍');

		button(modal, 'Save').click();

		expect(options.onSave).toHaveBeenCalledWith({
			id: expect.any(String),
			tag: 'food',
			header: '#food | 🍜Dish | 📍Place',
			trigger: 'food',
			snippet: '#food | 🍜${cursor} | 📍',
		});
	});

	it('prefills edit fields without the tag prefix', () => {
		const { modal } = openModal(existing, [existing]);
		const inputs = modal.contentEl.querySelectorAll('input');
		const textareas = modal.contentEl.querySelectorAll('textarea');
		expect((inputs[0] as HTMLInputElement).value).toBe('food');
		expect((inputs[1] as HTMLInputElement).value).toBe('food');
		expect((inputs[1] as HTMLInputElement).maxLength).toBe(
			MAX_TRIGGER_LENGTH,
		);
		expect((textareas[0] as HTMLTextAreaElement).value).toBe('🍜Dish | 📍Place');
		expect((textareas[1] as HTMLTextAreaElement).value).toBe(
			'🍜${cursor} | 📍',
		);
	});

	it('shows validation errors and does not save', () => {
		const { modal, options } = openModal(undefined, []);
		button(modal, 'Save').click();
		expect(options.onSave).not.toHaveBeenCalled();
		expect(modal.contentEl.textContent).toContain('Tag is required.');
	});

	it('requires a header, trigger, and insert template', () => {
		const { modal, options } = openModal(undefined, []);
		const inputs = modal.contentEl.querySelectorAll('input');
		setInput(inputs[0] as HTMLInputElement, 'food');
		button(modal, 'Save').click();
		expect(options.onSave).not.toHaveBeenCalled();
		expect(modal.contentEl.textContent).toContain('Table header is required.');
		expect(modal.contentEl.textContent).toContain('Trigger is required.');
		expect(modal.contentEl.textContent).toContain(
			'Insert template is required.',
		);
	});

	it('requires a second save after profile warnings', () => {
		const { modal, options } = openModal(undefined, []);
		const inputs = modal.contentEl.querySelectorAll('input');
		const textareas = modal.contentEl.querySelectorAll('textarea');
		setInput(inputs[0] as HTMLInputElement, 'food');
		setInput(textareas[0] as HTMLTextAreaElement, '🍜Dish | 📍Place');
		setInput(inputs[1] as HTMLInputElement, 'food');
		setInput(textareas[1] as HTMLTextAreaElement, '🍜');

		button(modal, 'Save').click();
		expect(options.onSave).not.toHaveBeenCalled();
		expect(modal.contentEl.textContent).toContain('Warnings');

		button(modal, 'Save').click();
		expect(options.onSave).toHaveBeenCalledTimes(1);
	});

	it('generates a snippet from the header', () => {
		const { modal } = openModal(undefined, []);
		const inputs = modal.contentEl.querySelectorAll('input');
		const textareas = modal.contentEl.querySelectorAll('textarea');
		setInput(inputs[0] as HTMLInputElement, 'food');
		setInput(textareas[0] as HTMLTextAreaElement, '🍜Dish | 📍Place');

		button(modal, 'Generate').click();

		expect((textareas[1] as HTMLTextAreaElement).value).toBe('🍜${cursor} | 📍');
	});

	it('applies the header returned by the column picker', () => {
		const { modal } = openModal(undefined, []);
		const header = modal.contentEl.querySelector('textarea') as HTMLTextAreaElement;
		const openSpy = vi
			.spyOn(Modal.prototype, 'open')
			.mockImplementation(function (this: Modal) {
				if (this instanceof CommonColumnsModal) {
					const options = (
						this as unknown as {
							options: {
								onConfirm: (header: string) => void;
							};
						}
					).options;
					options.onConfirm('📅Date | 💰Price:right:sum');
				}
			});
		try {
			button(modal, 'Choose columns...').click();
			expect(openSpy).toHaveBeenCalledTimes(1);
			expect(header.value).toBe('📅Date | 💰Price:right:sum');
		} finally {
			openSpy.mockRestore();
		}
	});

	it('shows header format hints and placeholder', () => {
		const { modal } = openModal(undefined, []);
		const header = modal.contentEl.querySelector('textarea') as HTMLTextAreaElement;
		expect(header.placeholder).toBe('📅Date | 🎪Activity | 📍Place');
		const text = modal.contentEl.textContent;
		expect(text).toContain('Format tips');
		expect(text).toContain(
			'Modifiers: :left / :center / :right for alignment; :sum for totals',
		);
		expect(text).toContain('The #tag is added automatically.');
	});

	it('deletes only after confirmation', () => {
		const onConfirm = vi.fn();
		const modal = new ConfirmDeleteModal({} as never, '#food', onConfirm);
		modal.onOpen();
		buttonFromContent(modal.contentEl, 'Delete').click();
		expect(onConfirm).toHaveBeenCalledTimes(1);
	});
});

function buttonFromContent(contentEl: HTMLElement, text: string): HTMLButtonElement {
	const found = [...contentEl.querySelectorAll('button')].find(
		(candidate) => candidate.textContent === text,
	);
	if (!found) {
		throw new Error(`button not found: ${text}`);
	}
	return found;
}
