// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import { TFile, TFolder } from 'obsidian';
import { FolderPickerModal } from './ui/folder-picker';
import { installObsidianDom } from './test-utils/dom';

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

describe('FolderPickerModal', () => {
	it('lists unselected folders and excludes root and files', () => {
		installObsidianDom();
		const app = {
			vault: {
				getAllLoadedFiles: () => [
					makeFolder('/'),
					makeFolder('Docs'),
					makeFolder('Docs/Sub'),
					makeFile('note.md'),
				],
			},
		};
		const modal = new FolderPickerModal(app as never, new Set(['docs']), vi.fn());
		expect(modal.getItems().map((folder) => folder.path)).toEqual(['Docs/Sub']);
		expect(modal.getItemText(makeFolder('Docs/Sub'))).toBe('Docs/Sub');
	});

	it('chooses a folder and closes', () => {
		installObsidianDom();
		const onChoose = vi.fn();
		const modal = new FolderPickerModal(
			{ vault: { getAllLoadedFiles: () => [] } } as never,
			new Set(),
			onChoose,
		);
		modal.onChooseItem(makeFolder('Archive'));
		expect(onChoose).toHaveBeenCalledWith('Archive');
	});
});
