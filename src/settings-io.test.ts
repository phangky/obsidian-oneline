import { describe, expect, it } from 'vitest';
import {
	createSettingsBackup,
	parseSettingsBackup,
	planSettingsImport,
	serializeSettingsBackup,
	settingsBackupFileName,
} from './settings-io';
import { DEFAULT_SETTINGS } from './settings-model';
import type { OneLineSettings, TagProfile } from './types';

const tripProfile: TagProfile = {
	id: 'p-trip',
	tag: 'trip',
	header:
		'#trip | 🌍Destination | 📅Date | 💰Cost(RM):right | ⭐Rating',
	trigger: 'trip',
	snippet: '#trip | 🌍 | 📅 | 💰 | ⭐',
};

const foodProfile: TagProfile = {
	id: 'p-food',
	tag: 'food',
	header: '#food | 🍜Dish | 📍Place',
	trigger: 'food',
	snippet: '#food | 🍜 | 📍',
};

function settingsWith(
	profiles: TagProfile[],
	override: Partial<OneLineSettings> = {},
): OneLineSettings {
	return {
		...DEFAULT_SETTINGS,
		profiles,
		...override,
	};
}

function backupOf(settings: OneLineSettings, version = '0.5.2') {
	return createSettingsBackup(
		settings,
		version,
		new Date('2026-12-25T00:00:00.000Z'),
	);
}

describe('settings backup serialization', () => {
	it('creates and round-trips a versioned envelope', () => {
		const envelope = backupOf(settingsWith([tripProfile]));
		expect(envelope).toMatchObject({
			app: 'oneline',
			kind: 'settings-backup',
			formatVersion: 1,
			exportedAt: '2026-12-25T00:00:00.000Z',
			pluginVersion: '0.5.2',
		});

		const parsed = parseSettingsBackup(serializeSettingsBackup(envelope));
		if (!parsed.ok) {
			throw new Error(parsed.error.key);
		}
		expect(parsed.backup.profileCount).toBe(1);
		expect(parsed.backup.columnCount).toBe(4);
		expect(parsed.backup.settings.profiles).toEqual([tripProfile]);
		expect(settingsBackupFileName(new Date('2026-12-25T00:00:00.000Z'))).toBe(
			'oneline-settings-2026-12-25.json',
		);
	});

	it('fills missing setting fields with defaults', () => {
		const parsed = parseSettingsBackup(
			JSON.stringify({
				app: 'oneline',
				kind: 'settings-backup',
				formatVersion: 1,
				settings: { profiles: [tripProfile] },
			}),
		);
		if (!parsed.ok) {
			throw new Error(parsed.error.key);
		}
		expect(parsed.backup.settings.prefix).toBe(';');
		expect(parsed.backup.settings.rowsPerPage).toBe(
			DEFAULT_SETTINGS.rowsPerPage,
		);
		expect(parsed.backup.exportedAt).toBe('');
		expect(parsed.backup.pluginVersion).toBe('');
	});

	it('rejects malformed backups with clear error keys', () => {
		const invalidJson = parseSettingsBackup('{');
		expect(invalidJson.ok).toBe(false);
		if (!invalidJson.ok) {
			expect(invalidJson.error.key).toBe('settings.backup.invalidJson');
		}

		const wrongApp = parseSettingsBackup(
			JSON.stringify({ app: 'other', kind: 'settings-backup' }),
		);
		expect(wrongApp.ok).toBe(false);
		if (!wrongApp.ok) {
			expect(wrongApp.error.key).toBe('settings.backup.invalidFormat');
		}

		const wrongVersion = parseSettingsBackup(
			JSON.stringify({
				app: 'oneline',
				kind: 'settings-backup',
				formatVersion: '1',
				settings: {},
			}),
		);
		expect(wrongVersion.ok).toBe(false);
		if (!wrongVersion.ok) {
			expect(wrongVersion.error.key).toBe('settings.backup.invalidFormat');
		}

		const missingSettings = parseSettingsBackup(
			JSON.stringify({
				app: 'oneline',
				kind: 'settings-backup',
				formatVersion: 1,
			}),
		);
		expect(missingSettings.ok).toBe(false);
		if (!missingSettings.ok) {
			expect(missingSettings.error.key).toBe(
				'settings.backup.missingSettings',
			);
		}

		const missingProfiles = parseSettingsBackup(
			JSON.stringify({
				app: 'oneline',
				kind: 'settings-backup',
				formatVersion: 1,
				settings: {},
			}),
		);
		expect(missingProfiles.ok).toBe(false);
		if (!missingProfiles.ok) {
			expect(missingProfiles.error.key).toBe(
				'settings.backup.missingSettings',
			);
		}

		const futureVersion = parseSettingsBackup(
			JSON.stringify({
				app: 'oneline',
				kind: 'settings-backup',
				formatVersion: 2,
				settings: {},
			}),
		);
		expect(futureVersion.ok).toBe(false);
		if (!futureVersion.ok) {
			expect(futureVersion.error).toEqual({
				key: 'settings.backup.unsupportedVersion',
				params: { version: 2, supported: 1 },
			});
		}
	});
});

describe('settings import planning', () => {
	it('replaces all settings and validates imported profiles', () => {
		const parsed = parseSettingsBackup(
			serializeSettingsBackup(backupOf(settingsWith([tripProfile]))),
		);
		if (!parsed.ok) {
			throw new Error(parsed.error.key);
		}
		const current = settingsWith([foodProfile], {
			prefix: ':',
			rowsPerPage: 50,
		});
		const plan = planSettingsImport(current, parsed.backup, 'replace');
		expect(plan.mode).toBe('replace');
		expect(plan.settings.profiles).toEqual([tripProfile]);
		expect(plan.settings.prefix).toBe(';');
		expect(plan.skippedProfiles).toEqual([]);
		expect(plan.errors).toEqual([]);
		expect(plan.warnings).toEqual([]);
	});

	it('reports invalid profiles as import errors', () => {
		const invalidProfile: TagProfile = {
			...tripProfile,
			snippet: undefined,
		};
		const parsed = parseSettingsBackup(
			serializeSettingsBackup(backupOf(settingsWith([invalidProfile]))),
		);
		if (!parsed.ok) {
			throw new Error(parsed.error.key);
		}
		const plan = planSettingsImport(settingsWith([]), parsed.backup, 'replace');
		expect(plan.errors).toContainEqual({
			profileTag: 'trip',
			message: { key: 'validation.snippetRequired' },
		});
	});

	it('merges new profiles, skips existing tags, and keeps current globals', () => {
		const current = settingsWith([foodProfile], {
			prefix: ':',
			rowsPerPage: 50,
		});
		const backupFood: TagProfile = {
			...foodProfile,
			header: '#food | 🍜Dish | 📍Place | ⭐Rating',
			snippet: '#food | 🍜 | 📍 | ⭐',
		};
		const modifiedBackup = parseSettingsBackup(
			serializeSettingsBackup(
				backupOf(settingsWith([backupFood, tripProfile])),
			),
		);
		if (!modifiedBackup.ok) {
			throw new Error(modifiedBackup.error.key);
		}

		const plan = planSettingsImport(current, modifiedBackup.backup, 'merge');
		expect(plan.mode).toBe('merge');
		expect(plan.settings.prefix).toBe(':');
		expect(plan.settings.rowsPerPage).toBe(50);
		expect(plan.settings.profiles.map((profile) => profile.tag)).toEqual([
			'food',
			'trip',
		]);
		expect(plan.settings.profiles[0]).toEqual(foodProfile);
		expect(plan.addedProfiles.map((profile) => profile.tag)).toEqual(['trip']);
		expect(plan.skippedProfiles.map((profile) => profile.tag)).toEqual(['food']);
		expect(plan.errors).toEqual([]);
	});

	it('regenerates colliding profile ids during merge', () => {
		const parsed = parseSettingsBackup(
			serializeSettingsBackup(backupOf(settingsWith([tripProfile]))),
		);
		if (!parsed.ok) {
			throw new Error(parsed.error.key);
		}
		const current = settingsWith([
			{ ...foodProfile, id: tripProfile.id },
		]);
		const plan = planSettingsImport(current, parsed.backup, 'merge');
		const added = plan.settings.profiles.find(
			(profile) => profile.tag === 'trip',
		);
		expect(added).toBeDefined();
		expect(added?.id).not.toBe(tripProfile.id);
		expect(plan.addedProfiles[0]?.id).toBe(added?.id);
	});

	it('reports merge conflicts with existing profiles', () => {
		const conflictingTrip: TagProfile = {
			...tripProfile,
			trigger: 'food',
		};
		const parsed = parseSettingsBackup(
			serializeSettingsBackup(backupOf(settingsWith([conflictingTrip]))),
		);
		if (!parsed.ok) {
			throw new Error(parsed.error.key);
		}
		const plan = planSettingsImport(
			settingsWith([foodProfile]),
			parsed.backup,
			'merge',
		);
		expect(plan.errors).toContainEqual({
			profileTag: 'trip',
			message: {
				key: 'validation.triggerDuplicate',
				params: { trigger: 'food' },
			},
		});
	});
});
