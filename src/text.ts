import type { CandidateLine } from './types';

const EMOJI_PATTERN = /\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]/u;
const KEYCAP_PATTERN = /^[0-9#*]\uFE0F?\u20E3$/u;
const FENCE_OPEN_PATTERN = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_PATTERN = /^ {0,3}(`{3,}|~{3,})\s*$/;

const segmenter =
	typeof Intl !== 'undefined' && 'Segmenter' in Intl
		? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
		: null;

export interface SplitIconResult {
	icon: string;
	name: string;
}

export interface CommentState {
	percent: boolean;
	html: boolean;
}

interface Fence {
	char: string;
	length: number;
	prefixed: boolean;
}

export function firstGrapheme(value: string): string {
	if (value.length === 0) {
		return '';
	}
	if (segmenter) {
		const iterator = segmenter.segment(value)[Symbol.iterator]();
		const first = iterator.next();
		if (!first.done) {
			return first.value.segment;
		}
	}
	return Array.from(value)[0] ?? '';
}

export function isEmojiGrapheme(value: string): boolean {
	return EMOJI_PATTERN.test(value) || KEYCAP_PATTERN.test(value);
}

export function splitIconAndName(value: string): SplitIconResult {
	const trimmed = value.trim();
	if (trimmed.length === 0) {
		return { icon: '', name: '' };
	}
	const first = firstGrapheme(trimmed);
	if (isEmojiGrapheme(first)) {
		return { icon: first, name: trimmed.slice(first.length).trim() };
	}
	return { icon: '', name: trimmed };
}

export function stripColumnIcon(value: string, icon: string): string {
	if (icon.length === 0 || !value.startsWith(icon)) {
		return value;
	}
	const rest = value.slice(icon.length);
	if (!hasNonEmojiContent(rest)) {
		return value;
	}
	return rest.trimStart();
}

function hasNonEmojiContent(value: string): boolean {
	const segments: string[] = segmenter
		? Array.from(segmenter.segment(value), (item) => item.segment)
		: Array.from(value);
	for (const text of segments) {
		if (/\s/u.test(text)) {
			continue;
		}
		if (!isEmojiGrapheme(text)) {
			return true;
		}
	}
	return false;
}

export function splitFields(text: string): string[] {
	const cells: string[] = [];
	let current = '';
	let index = 0;
	let inWikilink = false;
	let inCode = false;
	let codeTicks = 0;
	let inQuote = false;

	const pushCell = (): void => {
		cells.push(current.trim());
		current = '';
	};

	while (index < text.length) {
		const char = text.charAt(index);
		const next = index + 1 < text.length ? text.charAt(index + 1) : '';

		if (!inCode && char === '\\' && (next === '|' || next === '｜' || next === '\\')) {
			current += next;
			index += 2;
			continue;
		}

		if (inWikilink) {
			if (char === ']' && next === ']') {
				current += ']]';
				inWikilink = false;
				index += 2;
			} else {
				current += char;
				index += 1;
			}
			continue;
		}

		if (inCode) {
			if (char === '`') {
				let ticks = 0;
				while (index + ticks < text.length && text.charAt(index + ticks) === '`') {
					ticks += 1;
				}
				current += text.slice(index, index + ticks);
				index += ticks;
				if (ticks === codeTicks) {
					inCode = false;
					codeTicks = 0;
				}
			} else {
				current += char;
				index += 1;
			}
			continue;
		}

		if (inQuote) {
			current += char;
			if (char === '"') {
				inQuote = false;
			}
			index += 1;
			continue;
		}

		if (char === '[' && next === '[') {
			inWikilink = true;
			current += '[[';
			index += 2;
			continue;
		}

		if (char === '`') {
			let ticks = 0;
			while (index + ticks < text.length && text.charAt(index + ticks) === '`') {
				ticks += 1;
			}
			inCode = true;
			codeTicks = ticks;
			current += text.slice(index, index + ticks);
			index += ticks;
			continue;
		}

		if (char === '"') {
			inQuote = true;
			current += char;
			index += 1;
			continue;
		}

		if (char === '|' || char === '｜') {
			pushCell();
			index += 1;
			continue;
		}

		current += char;
		index += 1;
	}

	pushCell();
	return cells;
}

export function stripLinePrefixes(line: string): string {
	let text = line.replace(/^\uFEFF/, '');
	let previous = '';
	while (text !== previous) {
		previous = text;
		text = text
			.replace(/^[\s\u3000]+/, '')
			.replace(/^>\s?/, '')
			.replace(/^(?:[-*+]|\d+[.)])\s+/, '')
			.replace(/^\[[ xX]\]\s+/, '');
	}
	return text;
}

export function stripComments(line: string, state: CommentState): string {
	let output = '';
	let index = 0;
	let inCode = false;
	let codeTicks = 0;
	while (index < line.length) {
		if (state.percent) {
			const end = line.indexOf('%%', index);
			if (end === -1) {
				return output;
			}
			state.percent = false;
			index = end + 2;
			continue;
		}
		if (state.html) {
			const end = line.indexOf('-->', index);
			if (end === -1) {
				return output;
			}
			state.html = false;
			index = end + 3;
			continue;
		}

		const char = line.charAt(index);
		if (inCode) {
			if (char === '`') {
				let ticks = 0;
				while (
					index + ticks < line.length &&
					line.charAt(index + ticks) === '`'
				) {
					ticks += 1;
				}
				output += line.slice(index, index + ticks);
				index += ticks;
				if (ticks === codeTicks) {
					inCode = false;
					codeTicks = 0;
				}
			} else {
				output += char;
				index += 1;
			}
			continue;
		}

		if (char === '`') {
			let ticks = 0;
			while (
				index + ticks < line.length &&
				line.charAt(index + ticks) === '`'
			) {
				ticks += 1;
			}
			inCode = true;
			codeTicks = ticks;
			output += line.slice(index, index + ticks);
			index += ticks;
			continue;
		}

		if (line.startsWith('%%', index)) {
			state.percent = true;
			index += 2;
			continue;
		}
		if (line.startsWith('<!--', index)) {
			state.html = true;
			index += 4;
			continue;
		}

		output += char;
		index += 1;
	}
	return output;
}

function matchFenceOpening(line: string): Fence | null {
	const match = FENCE_OPEN_PATTERN.exec(line);
	if (!match) {
		return null;
	}
	const marker = match[1];
	if (!marker) {
		return null;
	}
	const char = marker.charAt(0);
	const info = match[2] ?? '';
	if (char === '`' && info.includes('`')) {
		return null;
	}
	return { char, length: marker.length, prefixed: false };
}

function isFenceClosing(line: string, fence: Fence): boolean {
	const match = FENCE_CLOSE_PATTERN.exec(line);
	if (!match) {
		return false;
	}
	const marker = match[1];
	if (!marker) {
		return false;
	}
	return marker.charAt(0) === fence.char && marker.length >= fence.length;
}

function hasBlockPrefix(line: string): boolean {
	return /^\s*(?:>\s*|[-*+]\s+|\d+[.)]\s+|\[[ xX]\]\s+)/u.test(line);
}

export function collectCandidateLines(content: string): CandidateLine[] {
	const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
	const lines = normalized.split('\n');
	const candidates: CandidateLine[] = [];
	const commentState: CommentState = { percent: false, html: false };
	let frontmatterChecked = false;
	let inFrontmatter = false;
	let fence: Fence | null = null;

	for (let index = 0; index < lines.length; index += 1) {
		const lineNumber = index + 1;
		const line = lines[index] ?? '';
		const trimmed = line.trim();

		if (!frontmatterChecked) {
			frontmatterChecked = true;
			if (index === 0 && trimmed === '---') {
				inFrontmatter = true;
				continue;
			}
		}

		if (inFrontmatter) {
			if (trimmed === '---' || trimmed === '...') {
				inFrontmatter = false;
			}
			continue;
		}

		if (fence) {
			const closing = fence.prefixed ? stripLinePrefixes(line) : line;
			if (isFenceClosing(closing, fence)) {
				fence = null;
			}
			continue;
		}

		const text = stripComments(line, commentState);
		if (text.trim().length === 0) {
			continue;
		}

		const opening = matchFenceOpening(stripLinePrefixes(text));
		if (opening) {
			opening.prefixed = hasBlockPrefix(text);
			fence = opening;
			continue;
		}

		candidates.push({ line: lineNumber, text });
	}

	return candidates;
}
