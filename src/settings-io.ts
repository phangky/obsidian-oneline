import { parseHeader } from './schema';
import {
	createProfileId,
	normalizeSettings,
	validateProfile,
} from './settings-model';
import type { Message, OneLineSettings, TagProfile } from './types';

export const SETTINGS_BACKUP_APP = 'oneline';
export const SETTINGS_BACKUP_KIND = 'settings-backup';
export const SETTINGS_BACKUP_FORMAT_VERSION = 1;

export interface SettingsBackupEnvelope {
	app: typeof SETTINGS_BACKUP_APP;
	kind: typeof SETTINGS_BACKUP_KIND;
	formatVersion: number;
	exportedAt: string;
	pluginVersion: string;
	settings: OneLineSettings;
}

export interface SettingsBackup {
	exportedAt: string;
	pluginVersion: string;
	settings: OneLineSettings;
	profileCount: number;
	columnCount: number;
}

export interface SettingsBackupIssue {
	profileTag: string;
	message: Message;
}

export type SettingsImportMode = 'merge' | 'replace';

export interface SettingsImportPlan {
	mode: SettingsImportMode;
	settings: OneLineSettings;
	addedProfiles: TagProfile[];
	skippedProfiles: TagProfile[];
	errors: SettingsBackupIssue[];
	warnings: SettingsBackupIssue[];
}

export type SettingsBackupParseResult =
	| { ok: true; backup: SettingsBackup }
	| { ok: false; error: Message };

export function createSettingsBackup(
	settings: OneLineSettings,
	pluginVersion: string,
	now: Date = new Date(),
): SettingsBackupEnvelope {
	return {
		app: SETTINGS_BACKUP_APP,
		kind: SETTINGS_BACKUP_KIND,
		formatVersion: SETTINGS_BACKUP_FORMAT_VERSION,
		exportedAt: now.toISOString(),
		pluginVersion,
		settings: normalizeSettings(settings),
	};
}

export function serializeSettingsBackup(envelope: SettingsBackupEnvelope): string {
	return `${JSON.stringify(envelope, null, 2)}\n`;
}

export function settingsBackupFileName(now: Date = new Date()): string {
	return `oneline-settings-${now.toISOString().slice(0, 10)}.json`;
}

export function parseSettingsBackup(text: string): SettingsBackupParseResult {
	let raw: unknown;
	try {
		raw = JSON.parse(text) as unknown;
	} catch {
		return { ok: false, error: { key: 'settings.backup.invalidJson' } };
	}
	if (!isRecord(raw)) {
		return { ok: false, error: { key: 'settings.backup.invalidFormat' } };
	}
	if (
		raw.app !== SETTINGS_BACKUP_APP ||
		raw.kind !== SETTINGS_BACKUP_KIND
	) {
		return { ok: false, error: { key: 'settings.backup.invalidFormat' } };
	}
	const formatVersion = raw.formatVersion;
	if (
		typeof formatVersion !== 'number' ||
		!Number.isInteger(formatVersion) ||
		formatVersion < 1
	) {
		return { ok: false, error: { key: 'settings.backup.invalidFormat' } };
	}
	if (formatVersion > SETTINGS_BACKUP_FORMAT_VERSION) {
		return {
			ok: false,
			error: {
				key: 'settings.backup.unsupportedVersion',
				params: {
					version: formatVersion,
					supported: SETTINGS_BACKUP_FORMAT_VERSION,
				},
			},
		};
	}
	if (
		!isRecord(raw.settings) ||
		!Array.isArray(raw.settings.profiles) ||
		raw.settings.profiles.some((profile) => !isRecord(profile))
	) {
		return { ok: false, error: { key: 'settings.backup.missingSettings' } };
	}
	const settings = normalizeSettings(raw.settings);
	return {
		ok: true,
		backup: {
			exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
			pluginVersion:
				typeof raw.pluginVersion === 'string' ? raw.pluginVersion : '',
			settings,
			profileCount: settings.profiles.length,
			columnCount: countColumns(settings.profiles),
		},
	};
}

export function planSettingsImport(
	currentSettings: OneLineSettings,
	backup: SettingsBackup,
	mode: SettingsImportMode,
): SettingsImportPlan {
	const current = normalizeSettings(currentSettings);
	if (mode === 'replace') {
		const settings = normalizeSettings(backup.settings);
		const issues = validateProfiles(
			settings.profiles,
			settings.profiles,
			settings.prefix,
		);
		return {
			mode,
			settings,
			addedProfiles: settings.profiles,
			skippedProfiles: [],
			errors: issues.errors,
			warnings: issues.warnings,
		};
	}

	const existingTags = new Set(
		current.profiles.map((profile) => profile.tag.trim().toLowerCase()),
	);
	const skippedProfiles = backup.settings.profiles.filter((profile) =>
		existingTags.has(profile.tag.trim().toLowerCase()),
	);
	const candidates = backup.settings.profiles.filter(
		(profile) => !existingTags.has(profile.tag.trim().toLowerCase()),
	);
	const usedIds = new Set(current.profiles.map((profile) => profile.id));
	const addedProfiles: TagProfile[] = candidates.map((profile) => {
		let id = profile.id;
		while (id.length === 0 || usedIds.has(id)) {
			id = createProfileId();
		}
		usedIds.add(id);
		return { ...profile, id };
	});
	const settings = normalizeSettings({
		...current,
		profiles: [...current.profiles, ...addedProfiles],
	});
	const issues = validateProfiles(
		addedProfiles,
		settings.profiles,
		current.prefix,
	);
	return {
		mode,
		settings,
		addedProfiles,
		skippedProfiles,
		errors: issues.errors,
		warnings: issues.warnings,
	};
}

function validateProfiles(
	profiles: readonly TagProfile[],
	allProfiles: readonly TagProfile[],
	prefix: string,
): { errors: SettingsBackupIssue[]; warnings: SettingsBackupIssue[] } {
	const errors: SettingsBackupIssue[] = [];
	const warnings: SettingsBackupIssue[] = [];
	for (const profile of profiles) {
		const result = validateProfile(profile, allProfiles, prefix);
		for (const message of result.errors) {
			errors.push({ profileTag: profile.tag, message });
		}
		for (const message of result.warnings) {
			warnings.push({ profileTag: profile.tag, message });
		}
	}
	return {
		errors: dedupeIssues(errors),
		warnings: dedupeIssues(warnings),
	};
}

function dedupeIssues(issues: readonly SettingsBackupIssue[]): SettingsBackupIssue[] {
	const seen = new Set<string>();
	const unique: SettingsBackupIssue[] = [];
	for (const issue of issues) {
		const key = `${issue.profileTag}\u0000${issue.message.key}\u0000${JSON.stringify(
			issue.message.params ?? {},
		)}`;
		if (seen.has(key)) {
			continue;
		}
		seen.add(key);
		unique.push(issue);
	}
	return unique;
}

function countColumns(profiles: readonly TagProfile[]): number {
	let count = 0;
	for (const profile of profiles) {
		const parsed = parseHeader(profile.header);
		count += parsed.schema?.columns.length ?? 0;
	}
	return count;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
