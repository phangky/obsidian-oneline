import type { Editor } from 'obsidian';
import { MAX_TRIGGER_LENGTH, triggerLength } from './constants';
import { CURSOR_MARKER } from './settings-model';
import { collectCandidateLines } from './text';
import type { OneLineSettings, TagProfile } from './types';

const TRIGGER_CHAR_PATTERN = /[\p{L}\p{N}_-]/u;
const TRIGGER_QUERY_PATTERN = /^[\p{L}\p{N}_-]*$/u;

export interface TriggerTarget {
	profile: TagProfile;
	start: number;
	length: number;
}

export interface PreparedSnippet {
	text: string;
	cursorOffset: number;
}

export interface TriggerQuery {
	start: number;
	query: string;
}

export function findTriggerQuery(
	text: string,
	prefix: string,
): TriggerQuery | null {
	const index = text.lastIndexOf(prefix);
	if (index === -1) {
		return null;
	}
	if (index > 0 && !/\s/u.test(text.charAt(index - 1))) {
		return null;
	}
	const query = text.slice(index + prefix.length);
	if (!TRIGGER_QUERY_PATTERN.test(query)) {
		return null;
	}
	return { start: index, query };
}

export function isDelimiterChar(char: string): boolean {
	return char.length > 0 && !TRIGGER_CHAR_PATTERN.test(char);
}

export function findTriggerBefore(
	text: string,
	profiles: readonly TagProfile[],
	prefix: string,
): TriggerTarget | null {
	const lower = text.toLowerCase();
	let best: TriggerTarget | null = null;

	for (const profile of profiles) {
		const trigger = (profile.trigger ?? '').trim();
		if (
			profile.tag.trim().length === 0 ||
			profile.header.trim().length === 0 ||
			trigger.length === 0 ||
			triggerLength(trigger) > MAX_TRIGGER_LENGTH
		) {
			continue;
		}
		const snippet = profile.snippet ?? '';
		if (snippet.trim().length === 0) {
			continue;
		}
		const token = `${prefix}${trigger}`;
		if (!lower.endsWith(token.toLowerCase())) {
			continue;
		}
		const start = text.length - token.length;
		if (start > 0 && !/\s/u.test(text.charAt(start - 1))) {
			continue;
		}
		if (best === null || token.length > best.length) {
			best = { profile, start, length: token.length };
		}
	}

	return best;
}

export function isInsideInlineCode(line: string, position: number): boolean {
	let index = 0;
	let inCode = false;
	let codeTicks = 0;

	while (index < line.length && index < position) {
		const char = line.charAt(index);
		if (char !== '`') {
			index += 1;
			continue;
		}
		let ticks = 0;
		while (index + ticks < line.length && line.charAt(index + ticks) === '`') {
			ticks += 1;
		}
		if (!inCode) {
			inCode = true;
			codeTicks = ticks;
		} else if (ticks === codeTicks) {
			inCode = false;
			codeTicks = 0;
		}
		index += ticks;
	}

	return inCode;
}

export function prepareSnippet(snippet: string): PreparedSnippet {
	const normalized = snippet.replace(/\r\n?/g, '\n');
	const index = normalized.indexOf(CURSOR_MARKER);
	if (index === -1) {
		return { text: normalized, cursorOffset: normalized.length };
	}
	const text = normalized.split(CURSOR_MARKER).join('');
	return { text, cursorOffset: index };
}

export function offsetToPosition(
	text: string,
	offset: number,
	startLine: number,
	startCh: number,
): { line: number; ch: number } {
	const clamped = Math.min(Math.max(0, offset), text.length);
	const before = text.slice(0, clamped);
	const lines = before.split('\n');
	if (lines.length === 1) {
		return { line: startLine, ch: startCh + before.length };
	}
	return {
		line: startLine + lines.length - 1,
		ch: (lines.at(-1) ?? '').length,
	};
}

export function isTriggerAllowed(
	content: string,
	lineNumber: number,
	line: string,
	tokenStart: number,
	tokenText: string,
): boolean {
	if (isInsideInlineCode(line, tokenStart)) {
		return false;
	}
	const candidate = collectCandidateLines(content).find(
		(item) => item.line === lineNumber,
	);
	if (!candidate) {
		return false;
	}
	return candidate.text.toLowerCase().includes(tokenText.toLowerCase());
}

export function expandTriggerBeforeCursor(
	editor: Editor,
	settings: OneLineSettings,
): void {
	const cursor = editor.getCursor();
	const line = editor.getLine(cursor.line);
	const text = line.slice(0, cursor.ch);
	const target = findTriggerBefore(text, settings.profiles, settings.prefix);
	if (!target) {
		return;
	}
	const tokenText = `${settings.prefix}${(target.profile.trigger ?? '').trim()}`;
	if (
		!isTriggerAllowed(
			editor.getValue(),
			cursor.line + 1,
			line,
			target.start,
			tokenText,
		)
	) {
		return;
	}
	const snippet = target.profile.snippet ?? '';
	if (snippet.trim().length === 0) {
		return;
	}
	const prepared = prepareSnippet(snippet);
	const from = { line: cursor.line, ch: target.start };
	const to = { line: cursor.line, ch: target.start + target.length };
	const cursorPos = offsetToPosition(
		prepared.text,
		prepared.cursorOffset,
		cursor.line,
		target.start,
	);
	editor.transaction({
		changes: [{ from, to, text: prepared.text }],
		selection: { from: cursorPos },
	});
}
