import { describe, expect, it } from 'vitest';
import { filterRecords } from './filter';
import { paginate } from './pagination';
import { parseRecordLine } from './parser';
import { formatQueryConditions, formatQueryTitle, parseQuery } from './query';
import {
	buildSchemaMap,
	parseHeader,
} from './schema';
import {
	RecordIndex,
	isPathIncluded,
	schemaSignature,
} from './record-index';
import {
	DEFAULT_SETTINGS,
	buildProfileValue,
	clampRowsPerPage,
	generateSnippetFromHeader,
	isHeaderStyle,
	isScopeMode,
	isSourceStyle,
	isTitleStyle,
	isValidPrefix,
	normalizeSettings,
	stripRecordTag,
	validatePrefix,
	validateProfile,
} from './settings-model';
import type {
	OneLineQuery,
	OneLineRecord,
	QueryCondition,
	TagProfile,
} from './types';

const profile: TagProfile = {
	id: 'p1',
	tag: 'food',
	header: '#food | 🍜Dish | 📍Place | 🌆City | 💰Price | 👤People | ⭐Rating',
	trigger: 'food',
	snippet: '#food | 🍜',
};

const built = buildSchemaMap([profile]);
if (!built.schemas.size) {
	throw new Error('test schema did not build');
}
const schemas = built.schemas;

function recordOf(line: string): ReturnType<typeof parseRecordLine> {
	return parseRecordLine(line, 'note.md', 7, schemas);
}

describe('schema edge cases', () => {
	it('accepts full-width pipes and trims segments', () => {
		const parsed = parseHeader(' #food ｜ 🍜 Dish ｜ 📍 Place ');
		expect(parsed.schema?.columns).toEqual([
			{ icon: '🍜', name: 'Dish', index: 0, align: 'left' },
			{ icon: '📍', name: 'Place', index: 1, align: 'left' },
		]);
	});

	it('accepts a tag with punctuation', () => {
		expect(parseHeader('#美食/面 | 🍜Dish').schema?.tag).toBe('美食/面');
	});

	it('rejects reserved and invalid column names', () => {
		expect(parseHeader('#food | limit').issues[0]?.code).toBe('column-reserved');
		expect(parseHeader('#food | a:b').issues[0]?.code).toBe('column-chars');
		expect(parseHeader('#food | a b').issues[0]?.code).toBe('column-space');
		expect(parseHeader('#food | ').issues[0]?.code).toBe('column-empty');
	});

	it('reports an empty tag profile and skips empty headers', () => {
		const result = buildSchemaMap([
			{ id: 'empty', tag: ' ', header: '#food | 🍜Dish' },
			{ id: 'headerless', tag: 'place', header: '' },
		]);
		expect(result.schemas.size).toBe(0);
		expect(result.issues.some((issue) => issue.code === 'profile-tag')).toBe(
			true,
		);
	});

	it('compares profile tags case-insensitively', () => {
		const result = buildSchemaMap([
			profile,
			{ ...profile, id: 'p2', tag: 'FOOD' },
		]);
		expect(result.schemas.get('food')?.tag).toBe('food');
		expect(result.issues.some((issue) => issue.code === 'profile-duplicate')).toBe(
			true,
		);
	});
});

describe('parser edge cases', () => {
	it('parses task, quote, and numbered prefixes', () => {
		for (const prefix of ['- [ ] ', '> ', '1. ', '* ', '+ ']) {
			const result = recordOf(`${prefix}#food | 🍜Dish`);
			expect(result.record?.cells[0]).toBe('🍜Dish');
		}
	});

	it('accepts no space after the tag and a full-width pipe', () => {
		expect(recordOf('#food|🍜Dish').record?.cells[0]).toBe('🍜Dish');
		expect(recordOf('#food｜🍜Dish').record?.cells[0]).toBe('🍜Dish');
	});

	it('uses the first token as the tag and ignores subtags', () => {
		expect(
			parseRecordLine('#food #other | 🍜Dish', 'x.md', 1, schemas).record,
		).toBeNull();
		expect(parseRecordLine('#food/面 | 🍜Dish', 'x.md', 1, schemas).record).toBe(
			null,
		);
	});

	it('keeps quotes in cells but protects the pipe', () => {
		expect(recordOf('#food | "a | b"').record?.cells[0]).toBe('"a | b"');
	});

	it('reports the expected and actual count', () => {
		const result = recordOf('#food | a | b');
		const issue = result.issues.find((item) => item.code === 'column-mismatch');
		expect(issue).toMatchObject({ expected: 6, actual: 2 });
		expect(result.record?.cells).toEqual(['a', 'b', '', '', '', '']);
	});

	it('removes a BOM before parsing', () => {
		expect(recordOf('\uFEFF#food | 🍜Dish').record?.cells[0]).toBe('🍜Dish');
	});
});

describe('query edge cases', () => {
	it('warns about empty keys and values', () => {
		const missingKey = parseQuery('#food :x', schemas, 20);
		const missingValue = parseQuery('#food City:', schemas, 20);
		expect(missingKey.issues.some((issue) => issue.code === 'query-condition')).toBe(
			true,
		);
		expect(
			missingValue.issues.some((issue) => issue.code === 'query-condition'),
		).toBe(true);
	});

	it('clamps per-page boundaries', () => {
		expect(parseQuery('#food per-page:1', schemas, 20).query?.perPage).toBe(1);
		expect(parseQuery('#food per-page:200', schemas, 20).query?.perPage).toBe(200);
		expect(parseQuery('#food per-page:201', schemas, 20).query?.perPage).toBe(200);
		expect(parseQuery('#food per-page:0', schemas, 20).query?.perPage).toBe(20);
	});

	it('keeps the last duplicate per-page and treats negated per-page as a column', () => {
		expect(
			parseQuery('#food per-page:3 per-page:5', schemas, 20).query?.perPage,
		).toBe(5);
		const negated = parseQuery('#food -per-page:5', schemas, 20);
		expect(negated.query?.conditions).toHaveLength(0);
		expect(negated.issues.some((issue) => issue.code === 'query-column')).toBe(
			true,
		);
	});

	it('unquotes keys and values', () => {
		const result = parseQuery('#food "City":"Kuching city"', schemas, 20);
		expect(result.query?.conditions[0]).toMatchObject({
			kind: 'column',
			columnName: 'City',
			value: 'Kuching city',
		});
	});

	it('formats conditions and titles including quoting', () => {
		const result = parseQuery(
			'#food City:"Kuching city" -People:"Alex"',
			schemas,
			20,
		);
		const query = result.query as OneLineQuery;
		expect(formatQueryConditions(query)).toBe(
			'City:"Kuching city" · -People:Alex',
		);
		expect(formatQueryTitle(query)).toBe(
			'#food · City:"Kuching city" · -People:Alex',
		);
	});

	it('skips empty bare words and keeps the query valid', () => {
		const result = parseQuery('#food - ""', schemas, 20);
		expect(result.query).not.toBeNull();
		expect(result.issues.some((issue) => issue.code === 'query-condition')).toBe(
			true,
		);
	});
});

describe('filter edge cases', () => {
	const records: OneLineRecord[] = [
		{
			sourcePath: 'a.md',
			line: 1,
			tag: 'food',
			cells: ['Laksa', 'Kuching', 'Alex'],
			raw: '',
		},
		{
			sourcePath: 'b.md',
			line: 1,
			tag: 'food',
			cells: ['Kolomee', 'Kuching', ''],
			raw: '',
		},
		{
			sourcePath: 'c.md',
			line: 1,
			tag: 'food',
			cells: ['Chicken rice', 'Kuala Lumpur', 'Alex'],
			raw: '',
		},
	];

	function query(conditions: QueryCondition[]): OneLineQuery {
		return {
			tag: 'food',
			conditions,
			perPage: 20,
			hiddenColumnIndexes: [],
			groupBy: null,
		};
	}

	function bare(value: string, negated = false): QueryCondition {
		return {
			kind: 'bare',
			value,
			negated,
			columnIndex: null,
			columnName: null,
		};
	}

	function column(index: number, value: string, negated = false): QueryCondition {
		return {
			kind: 'column',
			value,
			negated,
			columnIndex: index,
			columnName: null,
		};
	}

	it('does not exclude missing cells for a negated condition', () => {
		const result = filterRecords(records, query([column(2, 'Alex', true)]));
		expect(result.map((item) => item.sourcePath)).toEqual(['b.md']);
	});

	it('ANDs multiple negated conditions', () => {
		const result = filterRecords(
			records,
			query([column(1, 'Kuching', true), column(2, 'Alex', true)]),
		);
		expect(result).toEqual([]);
	});

	it('combines bare words and column conditions', () => {
		const result = filterRecords(
			records,
			query([bare('Kuching'), column(0, 'Laksa')]),
		);
		expect(result.map((item) => item.sourcePath)).toEqual(['a.md']);
	});

	it('keeps order and only searches cells for bare words', () => {
		const tagged: OneLineRecord = {
			sourcePath: 'd.md',
			line: 1,
			tag: 'Kuching',
			cells: ['Other'],
			raw: '',
		};
		expect(
			filterRecords([tagged], query([bare('Kuching')])).map(
				(item) => item.sourcePath,
			),
		).toEqual([]);
	});

	it('handles an empty condition list', () => {
		expect(filterRecords(records, query([])).map((item) => item.sourcePath)).toEqual(
			['a.md', 'b.md', 'c.md'],
		);
	});
});

describe('pagination edge cases', () => {
	it('returns an empty page when the input is empty', () => {
		const page = paginate([], 1, 10);
		expect(page).toEqual({
			items: [],
			page: 0,
			pageCount: 1,
			perPage: 1,
			total: 0,
		});
	});

	it('handles an exact multiple and an out-of-range page', () => {
		const items = [1, 2, 3, 4];
		expect(paginate(items, 2, 1).items).toEqual([3, 4]);
		expect(paginate(items, 2, 99).page).toBe(1);
	});

	it('clamps negative and fractional page sizes', () => {
		expect(paginate([1], -3, 0).perPage).toBe(1);
		expect(paginate([1], 2.9, 0).perPage).toBe(2);
	});
});

describe('record index edge cases', () => {
	it('handles include and exclude boundaries', () => {
		expect(isPathIncluded('Foo.md', ['Foo'], 'include')).toBe(false);
		expect(isPathIncluded('Foo/Bar.md', ['Foo'], 'include')).toBe(true);
		expect(isPathIncluded('Foo/Bar.md', ['Foo'], 'exclude')).toBe(false);
		expect(isPathIncluded('Foobar/x.md', ['Foo'], 'exclude')).toBe(true);
		expect(isPathIncluded('anything.md', [], 'all')).toBe(true);
		expect(isPathIncluded('anything.md', [], 'include')).toBe(false);
	});

	it('reports hasFile, count, clear, and remove', () => {
		const index = new RecordIndex();
		index.setSchemas(built);
		index.indexFile('a.md', '#food | 🍜Dish');
		expect(index.hasFile('a.md')).toBe(true);
		expect(index.getRecordCount()).toBe(1);
		expect(index.getRecords('FOOD')).toHaveLength(1);
		expect(index.removeFile('missing.md')).toBe(false);
		expect(index.removeFile('a.md')).toBe(true);
		expect(index.getRecordCount()).toBe(0);
		index.indexFile('a.md', '#food | 🍜Dish');
		index.clear();
		expect(index.getRecordCount()).toBe(0);
	});

	it('indexes nothing when there are no schemas', () => {
		const index = new RecordIndex();
		index.indexFile('a.md', '#food | 🍜Dish');
		expect(index.getRecords()).toEqual([]);
	});

	it('sorts issues by path', () => {
		const index = new RecordIndex();
		index.setSchemas(built);
		index.indexFile('b.md', '#food | a');
		index.indexFile('a.md', '#food | a');
		expect(index.getIssues().map((issue) => issue.sourcePath)).toEqual([
			'a.md',
			'b.md',
		]);
	});

	it('uses tag and header in the schema signature', () => {
		const first = schemaSignature([profile]);
		expect(schemaSignature([{ ...profile, trigger: 'food' }])).toBe(first);
		expect(schemaSignature([{ ...profile, header: '#food | 🍜Dish' }])).not.toBe(
			first,
		);
		expect(schemaSignature([{ ...profile, tag: 'drink' }])).not.toBe(first);
	});
});

describe('settings model edge cases', () => {
	it('falls back for unknown style and scope values', () => {
		const settings = normalizeSettings({
			titleStyle: 'unknown',
			headerStyle: 'unknown',
			sourceColumn: 'unknown',
			sourceLabel: 'unknown',
			sourceStyle: 'unknown',
			scanMode: 'unknown',
		});
		expect(settings.titleStyle).toBe('chips');
		expect(settings.headerStyle).toBe('continuous');
		expect(settings.sourceColumn).toBe('first');
		expect(settings.sourceLabel).toBe('title');
		expect(settings.sourceStyle).toBe('truncate');
		expect(settings.scanMode).toBe('all');
	});

	it('normalizes folders and retains explicit empty scope', () => {
		const settings = normalizeSettings({
			scopeFolders: [' /Foo/ ', 'foo', 'Bar\\Baz'],
			scanMode: 'include',
		});
		expect(settings.scopeFolders).toEqual(['Foo', 'Bar/Baz']);
		const explicitEmpty = normalizeSettings({
			scanMode: 'include',
			scopeFolders: [],
			includeFolders: ['Old'],
		});
		expect(explicitEmpty.scopeFolders).toEqual([]);
	});

	it('normalizes broken profiles and generates ids', () => {
		const settings = normalizeSettings({
			profiles: [
				null,
				{ id: 'same', tag: ' food ', header: '#food | 🍜Dish' },
				{ id: 'same', tag: 'drink', header: '#drink | 🥤Drink', trigger: '' },
			],
		});
		expect(settings.profiles).toHaveLength(2);
		expect(settings.profiles[0]?.id.length).toBeGreaterThan(0);
		expect(settings.profiles[1]?.trigger).toBeUndefined();
		expect(settings.profiles[1]?.snippet).toBeUndefined();
		expect(settings.profiles[0]?.id).not.toBe(settings.profiles[1]?.id);
	});

	it('validates emoji, flag, and reserved prefixes', () => {
		expect(isValidPrefix('🪄')).toBe(true);
		expect(isValidPrefix('🇲🇾')).toBe(true);
		expect(isValidPrefix('👍🏽')).toBe(true);
		expect(isValidPrefix('a')).toBe(false);
		expect(isValidPrefix('1')).toBe(false);
		expect(isValidPrefix(' ')).toBe(false);
		expect(isValidPrefix('#')).toBe(false);
		expect(isValidPrefix(';x')).toBe(false);
	});

	it('validates prefix against triggers case-insensitively', () => {
		expect(
			validatePrefix(':', [{ ...profile, trigger: 'food' }]),
		).toBeNull();
		expect(
			validatePrefix('-', [{ ...profile, trigger: 'Food-Drink' }]),
		).toEqual({
			key: 'settings.prefix.inTrigger',
			params: { trigger: 'Food-Drink' },
		});
	});

	it('clamps rows and handles invalid numbers', () => {
		expect(clampRowsPerPage(-1)).toBe(1);
		expect(clampRowsPerPage(0)).toBe(1);
		expect(clampRowsPerPage(2.9)).toBe(2);
		expect(clampRowsPerPage(201)).toBe(200);
		expect(clampRowsPerPage(Number.NaN)).toBe(DEFAULT_SETTINGS.rowsPerPage);
	});

	it('generates snippets for iconless headers and rejects invalid ones', () => {
		expect(generateSnippetFromHeader('#food | Dish | Place')).toBe(
			'#food | ${cursor} | ',
		);
		expect(generateSnippetFromHeader('#food')).toBeNull();
	});

	it('strips tags and prepends them when building profile values', () => {
		expect(stripRecordTag('#food | a | b')).toBe('a | b');
		expect(stripRecordTag('#food｜a')).toBe('a');
		expect(buildProfileValue('food', '#food | a')).toBe('#food | a');
		expect(buildProfileValue('', 'a')).toBe('');
		expect(buildProfileValue('food', '')).toBe('');
	});

	it('warns about multi-line snippet column mismatches', () => {
		const result = validateProfile(
			{
				...profile,
				trigger: 'food',
				snippet: '#food | a | b\nsecond line',
			},
			[profile],
			';',
		);
		expect(
			result.warnings.some((warning) => warning.key === 'validation.snippetColumns'),
		).toBe(true);
	});

	it('rejects invalid tags and duplicate triggers', () => {
		const invalid = validateProfile(
			{ ...profile, id: 'x', tag: 'a b' },
			[profile],
			';',
		);
		expect(invalid.errors.some((error) => error.key === 'validation.tagInvalid')).toBe(
			true,
		);
		const duplicate = validateProfile(
			{ ...profile, id: 'x', trigger: 'FOOD', snippet: '#food | a' },
			[{ ...profile, trigger: 'food' }],
			';',
		);
		expect(
			duplicate.errors.some((error) => error.key === 'validation.triggerDuplicate'),
		).toBe(true);
	});

	it('recognizes all style guards', () => {
		expect(isTitleStyle('off')).toBe(true);
		expect(isHeaderStyle('plain')).toBe(true);
		expect(isSourceStyle('full')).toBe(true);
		expect(isScopeMode('exclude')).toBe(true);
	});
});
