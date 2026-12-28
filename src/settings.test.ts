// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import { OneLineSettingTab } from './settings';
import {
	createSettingsBackup,
	parseSettingsBackup,
	planSettingsImport,
	serializeSettingsBackup,
} from './settings-io';
import { DEFAULT_SETTINGS } from './settings-model';
import { installObsidianDom } from './test-utils/dom';
import type { SettingsImportPlan } from './settings-io';
import type { OneLineSettings, TagProfile } from './types';

function createHarness(overrideDisplay = true) {
	const updates: OneLineSettings[] = [];
	const plugin = {
		settings: { ...DEFAULT_SETTINGS, profiles: [] } as OneLineSettings,
		manifest: { version: '0.5.2' },
		register: vi.fn(),
		updateSettings: vi.fn(async (next: OneLineSettings) => {
			updates.push(next);
			plugin.settings = next;
		}),
		indexer: {
			getSchemaIssues: () => [],
			getStatus: () => 'ready',
			getIndex: () => ({ getRecordCount: () => 0 }),
			onChange: () => () => {},
			rebuild: vi.fn(async () => {}),
		},
	};
	const tab = new OneLineSettingTab({} as never, plugin as never);
	if (overrideDisplay) {
		// Avoid building the full DOM settings page for these tests.
		(tab as unknown as { display: () => void }).display = () => {};
	}
	return { plugin, tab, updates };
}

beforeEach(() => {
	installObsidianDom();
	document.body.empty();
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('settings save ordering', () => {
	it('does not overwrite a pending debounced value when changing scope', async () => {
		const { plugin, tab } = createHarness();
		(tab as unknown as { scheduleSave: (patch: Partial<OneLineSettings>) => void }).scheduleSave(
			{ rowsPerPage: 50 },
		);
		await (tab as unknown as { setScopeMode: (mode: string) => Promise<void> }).setScopeMode(
			'exclude',
		);
		await (tab as unknown as { flushSave: () => Promise<void> }).flushSave();

		expect(plugin.settings.rowsPerPage).toBe(50);
		expect(plugin.settings.scanMode).toBe('exclude');
	});

	it('keeps a pending value when adding and removing a folder', async () => {
		const { plugin, tab } = createHarness();
		const withScope = plugin.settings as OneLineSettings;
		withScope.scanMode = 'include';
		withScope.scopeFolders = ['Old'];

		(tab as unknown as { scheduleSave: (patch: Partial<OneLineSettings>) => void }).scheduleSave(
			{ rowsPerPage: 30 },
		);
		await (tab as unknown as { addFolder: (path: string) => Promise<void> }).addFolder(
			'New',
		);
		await (tab as unknown as { flushSave: () => Promise<void> }).flushSave();
		expect(plugin.settings.rowsPerPage).toBe(30);
		expect(plugin.settings.scopeFolders).toEqual(['Old', 'New']);

		(tab as unknown as { scheduleSave: (patch: Partial<OneLineSettings>) => void }).scheduleSave(
			{ autoExpand: false },
		);
		await (tab as unknown as { removeFolder: (path: string) => Promise<void> }).removeFolder(
			'Old',
		);
		await (tab as unknown as { flushSave: () => Promise<void> }).flushSave();
		expect(plugin.settings.autoExpand).toBe(false);
		expect(plugin.settings.scopeFolders).toEqual(['New']);
	});

	it('flushes a pending value when the settings tab hides', async () => {
		const { plugin, tab } = createHarness();
		(tab as unknown as { scheduleSave: (patch: Partial<OneLineSettings>) => void }).scheduleSave(
			{ hideCellIcons: true },
		);
		tab.hide();
		await vi.waitFor(() => {
			expect(plugin.settings.hideCellIcons).toBe(true);
		});
	});
});

describe('declarative settings', () => {
	it('exposes groups, list, and searchable controls', () => {
		const { tab } = createHarness();
		const definitions = tab.getSettingDefinitions();
		const serialized = JSON.stringify(definitions);

		expect(
			definitions.some(
				(definition) => 'type' in definition && definition.type === 'list',
			),
		).toBe(true);
		expect(serialized).toContain('Tag profiles');
		expect(serialized).toContain('Backup & restore');
		expect(serialized).toContain('"key":"titleStyle"');
		expect(serialized).toContain('"key":"scanMode"');
		expect(serialized).toContain('"key":"groupEmptyLabel"');
		expect(serialized).toContain('"key":"groupRepeatLabel"');
		expect(serialized).toContain('"key":"totalRowStyle"');
	});

	it('reads and writes settings through control values', async () => {
		const { tab, plugin } = createHarness();

		expect(tab.getControlValue('titleStyle')).toBe('chips');
		await tab.setControlValue('titleStyle', 'inline');
		expect(plugin.settings.titleStyle).toBe('inline');

		await tab.setControlValue('rowsPerPage', '50');
		expect(plugin.settings.rowsPerPage).toBe(50);

		await tab.setControlValue('prefix', '::');
		expect(plugin.settings.prefix).toBe(':');

		await tab.setControlValue('rowsPerPage', '999');
		expect(plugin.settings.rowsPerPage).toBe(200);

		await tab.setControlValue('groupEmptyLabel', '  💠  ');
		expect(plugin.settings.groupEmptyLabel).toBe('💠');

		await tab.setControlValue('groupRepeatLabel', '   ');
		expect(plugin.settings.groupRepeatLabel).toBe('.');

		await tab.setControlValue('totalRowStyle', 'normal');
		expect(plugin.settings.totalRowStyle).toBe('normal');

		await tab.setControlValue('totalRowStyle', 'bold');
		expect(plugin.settings.totalRowStyle).toBe('bold');
	});

	it('ignores invalid control values', async () => {
		const { tab, plugin } = createHarness();
		const before = { ...plugin.settings };

		await tab.setControlValue('titleStyle', 'unknown');
		await tab.setControlValue('rowsPerPage', 'not-a-number');
		await tab.setControlValue('prefix', '#');

		expect(plugin.settings.titleStyle).toBe(before.titleStyle);
		expect(plugin.settings.rowsPerPage).toBe(before.rowsPerPage);
		expect(plugin.settings.prefix).toBe(before.prefix);
	});
});

describe('settings UI', () => {
	it('renders groups, profiles, and display settings', () => {
		const { tab, plugin } = createHarness(false);
		plugin.settings.profiles = [
			{
				id: 'p1',
				tag: 'food',
				header: '#food | 🍜Dish | 📍Place',
				trigger: 'food',
			},
		];
		tab.display();
		const text = tab.containerEl.textContent;
		expect(text).toContain('Tag profiles');
		expect(text).toContain('#food');
		expect(text).toContain('Table display');
		expect(text).toContain('Position');
		expect(text).toContain('Triggers');
		expect(text).toContain('Scanning');
	});

	it('exports settings as a JSON download', async () => {
		const { tab } = createHarness();
		const createObjectURL = vi.fn(() => 'blob:backup');
		const revokeObjectURL = vi.fn();
		const originalCreate = URL.createObjectURL;
		const originalRevoke = URL.revokeObjectURL;
		Object.defineProperty(URL, 'createObjectURL', {
			configurable: true,
			value: createObjectURL,
		});
		Object.defineProperty(URL, 'revokeObjectURL', {
			configurable: true,
			value: revokeObjectURL,
		});
		const captured: { anchor: HTMLAnchorElement | null } = {
			anchor: null,
		};
		const clickSpy = vi
			.spyOn(HTMLAnchorElement.prototype, 'click')
			.mockImplementation(function (this: HTMLAnchorElement) {
				captured.anchor = this;
			});
		try {
			await tab.exportSettings();
			expect(createObjectURL).toHaveBeenCalledTimes(1);
			expect(captured.anchor?.download).toMatch(
				/^oneline-settings-\d{4}-\d{2}-\d{2}\.json$/,
			);
			vi.runAllTimers();
			expect(revokeObjectURL).toHaveBeenCalledWith('blob:backup');
		} finally {
			clickSpy.mockRestore();
			Object.defineProperty(URL, 'createObjectURL', {
				configurable: true,
				value: originalCreate,
			});
			Object.defineProperty(URL, 'revokeObjectURL', {
				configurable: true,
				value: originalRevoke,
			});
		}
	});

	it('applies a replace import and refreshes settings', async () => {
		const { tab, plugin, updates } = createHarness();
		const profile: TagProfile = {
			id: 'p-imported',
			tag: 'trip',
			header: '#trip | 🌍Destination | 📅Date',
			trigger: 'trip',
			snippet: '#trip | 🌍 | 📅',
		};
		const backupSettings: OneLineSettings = {
			...DEFAULT_SETTINGS,
			prefix: ':',
			rowsPerPage: 30,
			profiles: [profile],
		};
		const parsed = parseSettingsBackup(
			serializeSettingsBackup(
				createSettingsBackup(backupSettings, '0.5.2'),
			),
		);
		if (!parsed.ok) {
			throw new Error(parsed.error.key);
		}
		const plan = planSettingsImport(plugin.settings, parsed.backup, 'replace');
		await (
			tab as unknown as {
				applySettingsImport: (plan: SettingsImportPlan) => Promise<void>;
			}
		).applySettingsImport(plan);

		expect(updates).toHaveLength(1);
		expect(plugin.settings.prefix).toBe(':');
		expect(plugin.settings.rowsPerPage).toBe(30);
		expect(plugin.settings.profiles).toEqual([profile]);
	});

	it('opens the file picker synchronously for import', () => {
		const { tab } = createHarness();
		const captured: { input: HTMLInputElement | null } = { input: null };
		const clickSpy = vi
			.spyOn(HTMLInputElement.prototype, 'click')
			.mockImplementation(function (this: HTMLInputElement) {
				captured.input = this;
			});
		try {
			tab.chooseSettingsBackup();
			expect(captured.input?.type).toBe('file');
			expect(captured.input?.accept).toBe('.json,application/json');
			expect(
				captured.input?.classList.contains('oneline-file-input'),
			).toBe(true);
			expect(clickSpy).toHaveBeenCalledTimes(1);
		} finally {
			clickSpy.mockRestore();
			captured.input?.remove();
		}
	});

	it('renders backup and restore controls', () => {
		const { tab } = createHarness(false);
		tab.display();
		const text = tab.containerEl.textContent;
		expect(text).toContain('Backup & restore');
		expect(text).toContain('Export settings');
		expect(text).toContain('Import settings');
		const buttons = [...tab.containerEl.querySelectorAll('button')].map(
			(button) => button.textContent,
		);
		expect(buttons).toContain('Export');
		expect(buttons).toContain('Import');
	});

	it('shows prefix validation errors and empty include warnings', () => {
		const { tab, plugin } = createHarness(false);
		tab.display();
		const prefix = [...tab.containerEl.querySelectorAll('input')].find(
			(input) => input.value === ';',
		);
		if (!prefix) {
			throw new Error('prefix input not found');
		}
		prefix.value = '#';
		prefix.dispatchEvent(new Event('input', { bubbles: true }));
		const prefixError = tab.containerEl.querySelector('.oneline-error');
		expect(prefixError?.classList.contains('is-hidden')).toBe(false);
		expect(prefixError?.textContent?.length).toBeGreaterThan(0);

		plugin.settings.scanMode = 'include';
		plugin.settings.scopeFolders = [];
		tab.display();
		expect(
			[...tab.containerEl.querySelectorAll('.oneline-error')].some(
				(element) => (element.textContent?.length ?? 0) > 0,
			),
		).toBe(true);
	});

	it('uses preset rows per page and keeps a custom current value', async () => {
		const { tab, plugin } = createHarness(false);
		plugin.settings.rowsPerPage = 25;
		tab.display();
		const select = [...tab.containerEl.querySelectorAll('select')].find(
			(candidate) =>
				[...candidate.options].some((option) => option.value === '200'),
		);
		if (!select) {
			throw new Error('rows per page select not found');
		}
		expect(select.value).toBe('25');
		expect([...select.options].map((option) => option.value)).toEqual([
			'10',
			'20',
			'25',
			'30',
			'50',
			'100',
			'200',
		]);

		select.value = '30';
		select.dispatchEvent(new Event('change', { bubbles: true }));
		await (tab as unknown as { flushSave: () => Promise<void> }).flushSave();
		expect(plugin.settings.rowsPerPage).toBe(30);
	});

	it('shows index status and disables the rebuild button while running', async () => {
		const { tab, plugin } = createHarness(false);
		let status: 'ready' | 'building' = 'ready';
		let finish: () => void = () => {};
		plugin.indexer.getStatus = () => status;
		plugin.indexer.rebuild = vi.fn(() => {
			status = 'building';
			return new Promise<void>((resolve) => {
				finish = () => {
					status = 'ready';
					resolve();
				};
			});
		});
		tab.display();
		const statusEl = tab.containerEl.querySelector('.oneline-index-status');
		expect(statusEl?.textContent).toBe('Index ready: 0 records.');
		const button = [...tab.containerEl.querySelectorAll('button')].find(
			(candidate) => candidate.textContent === 'Rebuild',
		);
		if (!button) {
			throw new Error('rebuild button not found');
		}

		button.click();
		await vi.waitFor(() => {
			expect(button.textContent).toBe('Rebuilding...');
			expect(button.disabled).toBe(true);
			expect(statusEl?.textContent).toBe('Index building...');
		});

		finish();
		await vi.waitFor(() => {
			expect(button.textContent).toBe('Rebuild');
			expect(button.disabled).toBe(false);
			expect(statusEl?.textContent).toBe('Index ready: 0 records.');
		});
	});

	it('hides source sub-options when the source column is hidden', async () => {
		const { tab, plugin } = createHarness(false);
		tab.display();
		const sourceSelect = [...tab.containerEl.querySelectorAll('select')].find(
			(candidate) =>
				[...candidate.options].some((option) => option.value === 'hidden'),
		);
		if (!sourceSelect) {
			throw new Error('source column select not found');
		}
		expect(tab.containerEl.textContent).toContain('Note title');
		expect(tab.containerEl.textContent).toContain('Truncate');

		sourceSelect.value = 'hidden';
		sourceSelect.dispatchEvent(new Event('change', { bubbles: true }));
		await vi.waitFor(() => {
			expect(plugin.settings.sourceColumn).toBe('hidden');
			expect(tab.containerEl.textContent).not.toContain('Note title');
			expect(tab.containerEl.textContent).not.toContain('Truncate');
		});
	});

	it('hides the title display when the source is shown as an icon', () => {
		const { tab, plugin } = createHarness(false);
		plugin.settings.sourceLabel = 'icon';
		tab.display();
		expect(tab.containerEl.textContent).toContain('Link icon');
		expect(tab.containerEl.textContent).not.toContain('Truncate');
	});
});
