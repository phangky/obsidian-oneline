import { describe, expect, it } from 'vitest';
import {
	collectCandidateLines,
	splitFields,
	splitIconAndName,
	stripColumnIcon,
	stripLinePrefixes,
} from './text';

describe('splitIconAndName', () => {
	it('splits the first emoji from the name', () => {
		expect(splitIconAndName('🍜Dish')).toEqual({ icon: '🍜', name: 'Dish' });
	});

	it('handles an emoji with a variation selector', () => {
		expect(splitIconAndName('🏞️Name')).toEqual({ icon: '🏞️', name: 'Name' });
	});

	it('handles a flag emoji', () => {
		expect(splitIconAndName('🇲🇾Malaysia')).toEqual({
			icon: '🇲🇾',
			name: 'Malaysia',
		});
	});

	it('keeps a name without an icon', () => {
		expect(splitIconAndName('Notes')).toEqual({ icon: '', name: 'Notes' });
	});

	it('does not treat a leading digit as an icon', () => {
		expect(splitIconAndName('2nd place')).toEqual({
			icon: '',
			name: '2nd place',
		});
	});
});

describe('splitFields', () => {
	it('splits plain fields', () => {
		expect(splitFields(' a | b ｜ c ')).toEqual(['a', 'b', 'c']);
	});

	it('keeps pipes inside wikilinks', () => {
		expect(splitFields(' [[Kuching Cafe|Cafe]] | Kuching ')).toEqual([
			'[[Kuching Cafe|Cafe]]',
			'Kuching',
		]);
	});

	it('unescapes escaped pipes', () => {
		expect(splitFields(' a \\| b | c ')).toEqual(['a | b', 'c']);
	});

	it('keeps pipes inside inline code', () => {
		expect(splitFields(' `a|b` | c ')).toEqual(['`a|b`', 'c']);
	});

	it('keeps pipes inside multi-backtick code spans', () => {
		expect(splitFields(' ``a|b`` | c ')).toEqual(['``a|b``', 'c']);
	});

	it('keeps pipes inside quotes', () => {
		expect(splitFields(' "a|b" | c ')).toEqual(['"a|b"', 'c']);
	});

	it('keeps empty cells', () => {
		expect(splitFields('a || c')).toEqual(['a', '', 'c']);
	});
});

describe('stripColumnIcon', () => {
	it('strips a leading column icon when content follows', () => {
		expect(stripColumnIcon('🍜Kolomee', '🍜')).toBe('Kolomee');
		expect(stripColumnIcon('📍Kuching Cafe', '📍')).toBe('Kuching Cafe');
		expect(stripColumnIcon('💰RM8', '💰')).toBe('RM8');
		expect(stripColumnIcon('👤[[Alex]], Mia', '👤')).toBe('[[Alex]], Mia');
	});

	it('keeps icon-only and all-emoji cells', () => {
		expect(stripColumnIcon('🍜', '🍜')).toBe('🍜');
		expect(stripColumnIcon('🍜 ', '🍜')).toBe('🍜 ');
		expect(stripColumnIcon('⭐⭐⭐🌗', '⭐')).toBe('⭐⭐⭐🌗');
		expect(stripColumnIcon('⭐🌗', '⭐')).toBe('⭐🌗');
		expect(stripColumnIcon('🍜🍜', '🍜')).toBe('🍜🍜');
	});

	it('strips the icon when text or numbers follow', () => {
		expect(stripColumnIcon('⭐ 4.5', '⭐')).toBe('4.5');
		expect(stripColumnIcon('⭐4.5', '⭐')).toBe('4.5');
	});

	it('keeps different icons and plain text', () => {
		expect(stripColumnIcon('📍Kuching', '🍜')).toBe('📍Kuching');
		expect(stripColumnIcon('Kuching', '📍')).toBe('Kuching');
	});
});

describe('stripLinePrefixes', () => {
	it('strips list and quote prefixes', () => {
		expect(stripLinePrefixes('- #food | Dish')).toBe('#food | Dish');
		expect(stripLinePrefixes('> - #food | Dish')).toBe('#food | Dish');
		expect(stripLinePrefixes('1. #food | Dish')).toBe('#food | Dish');
		expect(stripLinePrefixes('- [ ] #food | Dish')).toBe('#food | Dish');
		expect(stripLinePrefixes('   #food | Dish')).toBe('#food | Dish');
	});
});

describe('collectCandidateLines', () => {
	it('skips YAML frontmatter', () => {
		const content = [
			'---',
			'tags: [food]',
			'---',
			'#food | Dish',
			'',
		].join('\n');
		expect(collectCandidateLines(content)).toEqual([
			{ line: 4, text: '#food | Dish' },
		]);
	});

	it('skips fenced code blocks', () => {
		const content = [
			'#food | Before',
			'```',
			'#food | Inside',
			'```',
			'#food | After',
		].join('\n');
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | Before',
			'#food | After',
		]);
	});

	it('skips tilde fences and longer closing fences', () => {
		const content = [
			'~~~',
			'#food | Inside',
			'~~~~',
			'#food | After',
		].join('\n');
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | After',
		]);
	});

	it('skips inline comments but keeps the rest of the line', () => {
		const content = '#food | Dish %% note %% | Kuching';
		expect(collectCandidateLines(content)).toEqual([
			{ line: 1, text: '#food | Dish  | Kuching' },
		]);
	});

	it('skips block comments', () => {
		const content = ['%%', '#food | Inside', '%%', '#food | After'].join(
			'\n',
		);
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | After',
		]);
	});

	it('skips HTML comments', () => {
		const content = ['<!--', '#food | Inside', '-->', '#food | After'].join(
			'\n',
		);
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | After',
		]);
	});

	it('handles CRLF and a BOM', () => {
		const content = '\uFEFF#food | Dish\r\n#food | Laksa\r\n';
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | Dish',
			'#food | Laksa',
		]);
	});
});

describe('text edge cases', () => {
	it('splits full-width pipes and keeps empty fields', () => {
		expect(splitFields('a｜b')).toEqual(['a', 'b']);
		expect(splitFields('')).toEqual(['']);
	});

	it('does not throw on unbalanced code or quotes', () => {
		expect(splitFields('`a|b')).toEqual(['`a|b']);
		expect(splitFields('"a|b')).toEqual(['"a|b']);
	});

	it('strips nested Markdown prefixes', () => {
		expect(stripLinePrefixes('> - [ ] #food | a')).toBe('#food | a');
		expect(stripLinePrefixes('  1) #food | a')).toBe('#food | a');
		expect(stripLinePrefixes('\uFEFF#food | a')).toBe('#food | a');
	});

	it('skips fenced code inside a blockquote', () => {
		const content = ['> ```', '> #food | Inside', '> ```', '#food | After'].join(
			'\n',
		);
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | After',
		]);
	});

	it('skips fenced code inside a list item', () => {
		const content = ['- ```', '  #food | Inside', '  ```', '#food | After'].join(
			'\n',
		);
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | After',
		]);
	});

	it('skips an unclosed fence to the end of the file', () => {
		const content = ['```', '#food | Inside', '#food | Still inside'].join('\n');
		expect(collectCandidateLines(content)).toEqual([]);
	});

	it('does not close an unprefixed fence on a list-looking fence line', () => {
		const content = ['```', '- ```', '#food | Inside', '```', '#food | After'].join(
			'\n',
		);
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | After',
		]);
	});

	it('does not treat comment markers inside inline code as comments', () => {
		const content = '#food | `a%%b`\n#food | `a<!--b-->c`\n';
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | `a%%b`',
			'#food | `a<!--b-->c`',
		]);
	});

	it('still strips comments outside inline code', () => {
		expect(
			collectCandidateLines('#food | a %% note %%').map((line) => line.text),
		).toEqual(['#food | a ']);
	});

	it('closes frontmatter with either marker', () => {
		const content = ['---', 'title: x', '...', '#food | After'].join('\n');
		expect(collectCandidateLines(content).map((line) => line.text)).toEqual([
			'#food | After',
		]);
	});
});
