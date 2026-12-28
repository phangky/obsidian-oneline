import type { SettingDefinitionItem } from 'obsidian';
import type OneLinePlugin from './main';
import { t } from './i18n';
import { validatePrefix, rowsPerPageOptions } from './settings-model';
import { firstGrapheme } from './text';
import type {
	HeaderStyle,
	TagProfile,
	TitleStyle,
} from './types';

export interface SettingsDefinitionsHost {
	plugin: OneLinePlugin;
	profileSummary(profile: TagProfile): string;
	openProfile(profile: TagProfile | null): void;
	deleteProfile(index: number): void;
	renderSchemaIssues(container: HTMLElement): void;
	renderBackupSettings(container: HTMLElement): void;
	renderTitlePreview(container: HTMLElement, style: TitleStyle): void;
	renderHeaderPreview(container: HTMLElement, style: HeaderStyle): void;
	renderFolderSettings(container: HTMLElement): void;
	renderRebuildSettings(container: HTMLElement, clear: boolean): void;
}

export function buildSettingDefinitions(
	host: SettingsDefinitionsHost,
): SettingDefinitionItem[] {
	const settings = host.plugin.settings;
	const sourceVisible = settings.sourceColumn !== 'hidden';
	const sourceTitleVisible = sourceVisible && settings.sourceLabel === 'title';
	const scopeFoldersVisible = settings.scanMode !== 'all';

	return [
		{
			type: 'list',
			heading: t('settings.profiles.heading'),
			emptyState: t('settings.profiles.empty'),
			addItem: {
				name: t('settings.profiles.add'),
				action: () => host.openProfile(null),
			},
			onDelete: (index) => host.deleteProfile(index),
			items: settings.profiles.map((profile) => ({
				name: `#${profile.tag}`,
				desc: host.profileSummary(profile),
				action: () => host.openProfile(profile),
			})),
		},
		{
			name: t('settings.issues'),
			searchable: false,
			visible: () => host.plugin.indexer.getSchemaIssues().length > 0,
			render: (setting) => {
				setting.settingEl.empty();
				host.renderSchemaIssues(setting.settingEl);
			},
		},
		{
			type: 'group',
			heading: t('settings.backup.heading'),
			items: [
				{
					name: '',
					searchable: false,
					render: (setting) => {
						setting.settingEl.empty();
						host.renderBackupSettings(setting.settingEl);
					},
				},
			],
		},
		{
			type: 'group',
			heading: t('settings.display.heading'),
			items: [
				{
					name: t('settings.hideIcons.name'),
					desc: t('settings.hideIcons.desc'),
					control: { type: 'toggle', key: 'hideCellIcons' },
				},
				{
					name: t('settings.title.name'),
					desc: t('settings.title.desc'),
					control: {
						type: 'dropdown',
						key: 'titleStyle',
						options: {
							off: t('settings.title.off'),
							chips: t('settings.title.chips'),
							inline: t('settings.title.inline'),
							'two-line': t('settings.title.twoLine'),
						},
					},
				},
				{
					name: '',
					searchable: false,
					render: (setting) => {
						setting.settingEl.empty();
						const preview = setting.settingEl.createDiv({
							cls: 'oneline-title-preview',
						});
						host.renderTitlePreview(preview, settings.titleStyle);
					},
				},
				{
					name: t('settings.headerStyle.name'),
					desc: t('settings.headerStyle.desc'),
					control: {
						type: 'dropdown',
						key: 'headerStyle',
						options: {
							continuous: t('settings.headerStyle.continuous'),
							segmented: t('settings.headerStyle.segmented'),
							minimal: t('settings.headerStyle.minimal'),
							plain: t('settings.headerStyle.plain'),
						},
					},
				},
				{
					name: '',
					searchable: false,
					render: (setting) => {
						setting.settingEl.empty();
						const preview = setting.settingEl.createDiv({
							cls: 'oneline-header-preview',
						});
						host.renderHeaderPreview(preview, settings.headerStyle);
					},
				},
				{
					name: t('settings.rows.name'),
					desc: t('settings.rows.desc'),
					control: {
						type: 'dropdown',
						key: 'rowsPerPage',
						options: Object.fromEntries(
							rowsPerPageOptions(settings.rowsPerPage).map((value) => [
								String(value),
								String(value),
							]),
						),
					},
				},
				{
					name: t('settings.totalStyle.name'),
					desc: t('settings.totalStyle.desc'),
					control: {
						type: 'dropdown',
						key: 'totalRowStyle',
						options: {
							normal: t('settings.totalStyle.normal'),
							bold: t('settings.totalStyle.bold'),
						},
					},
				},
			],
		},
		{
			type: 'group',
			heading: t('settings.grouping.heading'),
			items: [
				{
					name: t('settings.groupEmptyLabel.name'),
					desc: t('settings.groupEmptyLabel.desc'),
					control: {
						type: 'text',
						key: 'groupEmptyLabel',
						placeholder: t('table.emptyGroupDefault'),
					},
				},
				{
					name: t('settings.groupRepeatLabel.name'),
					desc: t('settings.groupRepeatLabel.desc'),
					control: {
						type: 'text',
						key: 'groupRepeatLabel',
						placeholder: '.',
					},
				},
			],
		},
		{
			type: 'group',
			heading: t('settings.source.heading'),
			items: [
				{
					name: t('settings.sourceColumn.name'),
					desc: t('settings.sourceColumn.desc'),
					control: {
						type: 'dropdown',
						key: 'sourceColumn',
						options: {
							hidden: t('settings.sourceColumn.hidden'),
							first: t('settings.sourceColumn.first'),
							last: t('settings.sourceColumn.last'),
						},
					},
				},
				{
					name: t('settings.sourceHeader.name'),
					desc: t('settings.sourceHeader.desc'),
					visible: sourceVisible,
					control: {
						type: 'text',
						key: 'sourceHeader',
						placeholder: `🔗 ${t('table.source')}`,
					},
				},
				{
					name: t('settings.sourceLabel.name'),
					desc: t('settings.sourceLabel.desc'),
					visible: sourceVisible,
					control: {
						type: 'dropdown',
						key: 'sourceLabel',
						options: {
							title: t('settings.sourceLabel.title'),
							icon: t('settings.sourceLabel.icon'),
						},
					},
				},
				{
					name: t('settings.sourceStyle.name'),
					desc: t('settings.sourceStyle.desc'),
					visible: sourceTitleVisible,
					control: {
						type: 'dropdown',
						key: 'sourceStyle',
						options: {
							truncate: t('settings.sourceStyle.truncate'),
							wrap: t('settings.sourceStyle.wrap'),
							full: t('settings.sourceStyle.full'),
						},
					},
				},
			],
		},
		{
			type: 'group',
			heading: t('settings.triggers.heading'),
			items: [
				{
					name: t('settings.prefix.name'),
					desc: t('settings.prefix.desc'),
					control: {
						type: 'text',
						key: 'prefix',
						placeholder: ';',
						validate: (value) => {
							const candidate = firstGrapheme(value.trim());
							const error = validatePrefix(candidate, settings.profiles);
							return error ? t(error.key, error.params) : undefined;
						},
					},
				},
				{
					name: t('settings.autoExpand.name'),
					desc: t('settings.autoExpand.desc'),
					control: { type: 'toggle', key: 'autoExpand' },
				},
			],
		},
		{
			type: 'group',
			heading: t('settings.scanning.heading'),
			items: [
				{
					name: t('settings.scope.name'),
					desc: t('settings.scope.desc'),
					control: {
						type: 'dropdown',
						key: 'scanMode',
						options: {
							all: t('settings.scope.all'),
							include: t('settings.scope.include'),
							exclude: t('settings.scope.exclude'),
						},
					},
				},
				{
					name: t('settings.scope.folders'),
					desc: t('settings.scope.help'),
					visible: scopeFoldersVisible,
					render: (setting) => {
						setting.settingEl.empty();
						host.renderFolderSettings(setting.settingEl);
					},
				},
				{
					name: t('settings.rebuild.name'),
					desc: t('settings.rebuild.desc'),
					render: (setting) => {
						host.renderRebuildSettings(setting.settingEl, true);
					},
				},
			],
		},
	];
}
