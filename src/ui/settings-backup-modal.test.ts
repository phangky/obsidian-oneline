// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('../test-utils/obsidian-mock'));

import {
	createSettingsBackup,
	parseSettingsBackup,
	serializeSettingsBackup,
} from '../settings-io';
import type { SettingsImportPlan } from '../settings-io';
import { DEFAULT_SETTINGS } from '../settings-model';
import { installObsidianDom } from '../test-utils/dom';
import { SettingsImportModal } from './settings-backup-modal';
import type { OneLineSettings, TagProfile } from '../types';

const foodProfile: TagProfile = {
	id: 'p-food',
	tag: 'food',
	header: '#food | 🍜Dish | 📍Place',
	trigger: 'food',
	snippet: '#food | 🍜 | 📍',
};

const tripProfile: TagProfile = {
	id: 'p-trip',
	tag: 'trip',
	header: '#trip | 🌍Destination | 📅Date',
	trigger: 'trip',
	snippet: '#trip | 🌍 | 📅',
};

function settingsWith(profiles: TagProfile[]): OneLineSettings {
	return { ...DEFAULT_SETTINGS, profiles };
}

function backupOf(settings: OneLineSettings) {
	const parsed = parseSettingsBackup(
		serializeSettingsBackup(
			createSettingsBackup(
				settings,
				'0.5.2',
				new Date('2026-12-25T00:00:00.000Z'),
			),
		),
	);
	if (!parsed.ok) {
		throw new Error(parsed.error.key);
	}
	return parsed.backup;
}

function openModal(
	backup: ReturnType<typeof backupOf>,
	currentSettings: OneLineSettings,
) {
	const onImport = vi.fn<(plan: SettingsImportPlan) => void>();
	const modal = new SettingsImportModal({} as never, {
		backup,
		currentSettings,
		onImport,
	});
	modal.onOpen();
	return { modal, onImport };
}

function button(modal: SettingsImportModal, text: string): HTMLButtonElement {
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

describe('SettingsImportModal', () => {
	it('defaults to merging profiles and reports skipped tags', () => {
		const backup = backupOf(settingsWith([foodProfile, tripProfile]));
		const { modal, onImport } = openModal(backup, settingsWith([foodProfile]));
		expect(modal.contentEl.textContent).toContain('OneLine 0.5.2');
		expect(modal.contentEl.textContent).toContain(
			'Profiles to add: 1 · Existing kept: 1',
		);
		expect(modal.contentEl.textContent).toContain(
			'Skipped existing profiles: #food',
		);

		button(modal, 'Import').click();
		expect(onImport).toHaveBeenCalledTimes(1);
		const plan = onImport.mock.calls[0]?.[0];
		expect(plan?.mode).toBe('merge');
		expect(plan?.addedProfiles.map((profile) => profile.tag)).toEqual(['trip']);
	});

	it('switches to replace mode with an explicit warning and button label', () => {
		const backup = backupOf(settingsWith([foodProfile, tripProfile]));
		const { modal, onImport } = openModal(backup, settingsWith([foodProfile]));
		const select = modal.contentEl.querySelector<HTMLSelectElement>('select');
		if (!select) {
			throw new Error('mode select not found');
		}
		select.value = 'replace';
		select.dispatchEvent(new Event('change', { bubbles: true }));

		expect(modal.contentEl.textContent).toContain(
			'All current OneLine settings and profiles will be replaced by this backup. Profiles in backup: 2.',
		);
		const replace = button(modal, 'Replace all settings');
		replace.click();
		expect(onImport).toHaveBeenCalledTimes(1);
		expect(onImport.mock.calls[0]?.[0].mode).toBe('replace');
	});

	it('disables import when profile validation finds errors', () => {
		const invalid = { ...tripProfile, snippet: undefined };
		const backup = backupOf(settingsWith([invalid]));
		const { modal, onImport } = openModal(backup, settingsWith([]));
		expect(modal.contentEl.textContent).toContain('Fix these errors');
		expect(modal.contentEl.textContent).toContain(
			'#trip: Insert template is required.',
		);
		const importButton = button(modal, 'Import');
		expect(importButton.disabled).toBe(true);
		importButton.click();
		expect(onImport).not.toHaveBeenCalled();
	});

	it('keeps import enabled when only profile warnings exist', () => {
		const warningProfile: TagProfile = {
			...tripProfile,
			snippet: '#trip | 🌍',
		};
		const backup = backupOf(settingsWith([warningProfile]));
		const { modal, onImport } = openModal(backup, settingsWith([]));
		expect(modal.contentEl.textContent).toContain('Warnings');
		const importButton = button(modal, 'Import');
		expect(importButton.disabled).toBe(false);
		importButton.click();
		expect(onImport).toHaveBeenCalledTimes(1);
	});
});
