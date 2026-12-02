import { EditorSuggest } from 'obsidian';
import type {
	App,
	Editor,
	EditorPosition,
	EditorSuggestContext,
	EditorSuggestTriggerInfo,
	TFile,
} from 'obsidian';
import type OneLinePlugin from './main';
import { MAX_TRIGGER_LENGTH, triggerLength } from './constants';
import { t } from './i18n';
import { stripRecordTag } from './settings-model';
import {
	findTriggerQuery,
	isTriggerAllowed,
	offsetToPosition,
	prepareSnippet,
} from './trigger';
import type { TagProfile } from './types';

interface TriggerSuggestion {
	profile: TagProfile;
	label: string;
}

export class TriggerSuggest extends EditorSuggest<TriggerSuggestion> {
	private readonly plugin: OneLinePlugin;

	constructor(app: App, plugin: OneLinePlugin) {
		super(app);
		this.plugin = plugin;
		this.limit = 20;
	}

	onTrigger(
		cursor: EditorPosition,
		editor: Editor,
		file: TFile | null,
	): EditorSuggestTriggerInfo | null {
		if (!file) {
			return null;
		}
		const profiles = this.activeProfiles();
		if (profiles.length === 0) {
			return null;
		}
		const line = editor.getLine(cursor.line);
		const before = line.slice(0, cursor.ch);
		const found = findTriggerQuery(before, this.plugin.settings.prefix);
		if (!found || found.query.length === 0) {
			return null;
		}
		const query = found.query.toLowerCase();
		if (
			!profiles.some((profile) =>
				(profile.trigger ?? '').trim().toLowerCase().startsWith(query),
			)
		) {
			return null;
		}
		const token = `${this.plugin.settings.prefix}${found.query}`;
		if (
			!isTriggerAllowed(
				editor.getValue(),
				cursor.line + 1,
				line,
				found.start,
				token,
			)
		) {
			return null;
		}
		return {
			start: { line: cursor.line, ch: found.start },
			end: cursor,
			query: found.query,
		};
	}

	getSuggestions(context: EditorSuggestContext): TriggerSuggestion[] {
		const query = context.query.toLowerCase();
		const prefix = this.plugin.settings.prefix;
		return this.activeProfiles()
			.filter((profile) =>
				(profile.trigger ?? '').trim().toLowerCase().startsWith(query),
			)
			.map((profile) => ({
				profile,
				label: `${prefix}${(profile.trigger ?? '').trim()}`,
			}));
	}

	renderSuggestion(suggestion: TriggerSuggestion, el: HTMLElement): void {
		el.addClass('oneline-suggest');
		el.createDiv({
			cls: 'oneline-suggest-label',
			text: suggestion.label,
		});
		el.createDiv({
			cls: 'oneline-suggest-tag',
			text: `#${suggestion.profile.tag}`,
		});
		const preview = stripRecordTag(
			prepareSnippet(suggestion.profile.snippet ?? '').text,
		)
			.replace(/\s+/g, ' ')
			.trim();
		el.createDiv({
			cls: 'oneline-suggest-preview',
			text: preview,
		});
		el.createDiv({
			cls: 'oneline-suggest-hint',
			text: t('suggest.insertHint'),
		});
	}

	selectSuggestion(suggestion: TriggerSuggestion): void {
		const context = this.context;
		if (!context) {
			return;
		}
		const snippet = suggestion.profile.snippet ?? '';
		if (snippet.trim().length === 0) {
			return;
		}
		const prepared = prepareSnippet(snippet);
		const cursor = offsetToPosition(
			prepared.text,
			prepared.cursorOffset,
			context.start.line,
			context.start.ch,
		);
		context.editor.transaction({
			changes: [
				{
					from: context.start,
					to: context.end,
					text: prepared.text,
				},
			],
			selection: { from: cursor },
		});
		this.close();
	}

	private activeProfiles(): TagProfile[] {
		return this.plugin.settings.profiles.filter((profile) => {
			const trigger = (profile.trigger ?? '').trim();
			return (
				profile.tag.trim().length > 0 &&
				profile.header.trim().length > 0 &&
				trigger.length > 0 &&
				triggerLength(trigger) <= MAX_TRIGGER_LENGTH &&
				(profile.snippet ?? '').trim().length > 0
			);
		});
	}
}
