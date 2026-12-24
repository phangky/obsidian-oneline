import { describe, expect, it } from 'vitest';
import { MAX_TRIGGER_LENGTH } from './constants';
import { buildSchemaMap, parseHeader } from './schema';
import type { TagProfile } from './types';

function schemaOf(header: string) {
	const result = parseHeader(header);
	if (!result.schema) {
		throw new Error(
			`expected a schema, got: ${result.issues.map((issue) => issue.message.key).join('; ')}`,
		);
	}
	return result.schema;
}

describe('parseHeader', () => {
	it('parses icons and column names', () => {
		const schema = schemaOf(
			'#food | 🍜Dish | 📍Place | 🌆City | 💰Price | 👤People | ⭐Rating',
		);
		expect(schema.tag).toBe('food');
		expect(schema.columns.map((column) => [column.icon, column.name])).toEqual([
			['🍜', 'Dish'],
			['📍', 'Place'],
			['🌆', 'City'],
			['💰', 'Price'],
			['👤', 'People'],
			['⭐', 'Rating'],
		]);
	});

	it('supports a column without an icon', () => {
		const schema = schemaOf('#food | 🍜Dish | Notes');
		expect(schema.columns.at(1)).toMatchObject({ icon: '', name: 'Notes' });
	});

	it('parses per-column alignment suffixes', () => {
		const schema = schemaOf(
			'#food | 🍜Dish | 📍Place:center | 💰Price:RIGHT | Notes:left',
		);
		expect(schema.columns.map((column) => column.align)).toEqual([
			'left',
			'center',
			'right',
			'left',
		]);
		expect(schema.columns.map((column) => column.name)).toEqual([
			'Dish',
			'Place',
			'Price',
			'Notes',
		]);
	});

	it('parses sum suffixes with or without alignment', () => {
		const schema = schemaOf(
			'#food | 🍜Dish | 💰Price:right:sum | ⭐Rating:sum:center',
		);
		expect(schema.columns.map((column) => column.name)).toEqual([
			'Dish',
			'Price',
			'Rating',
		]);
		expect(schema.columns.map((column) => column.align)).toEqual([
			'left',
			'right',
			'center',
		]);
		expect(schema.columns.map((column) => column.summarize)).toEqual([
			undefined,
			true,
			true,
		]);
	});

	it('rejects unknown alignment suffixes', () => {
		const result = parseHeader('#food | 💰Price:middle');
		expect(result.schema).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'column-chars')).toBe(
			true,
		);
	});

	it('supports full-width pipes', () => {
		const schema = schemaOf('#food｜🍜Dish｜📍Place');
		expect(schema.columns).toHaveLength(2);
	});

	it('rejects a missing tag', () => {
		const result = parseHeader('food | 🍜Dish');
		expect(result.schema).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'header-tag')).toBe(true);
	});

	it('rejects a header without columns', () => {
		const result = parseHeader('#food');
		expect(result.schema).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'header-columns')).toBe(true);
	});

	it('rejects duplicate column names case-insensitively', () => {
		const result = parseHeader('#food | 🍜Dish | 🍜dish');
		expect(result.schema).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'column-duplicate')).toBe(true);
	});

	it('rejects reserved names', () => {
		for (const name of ['per-page', 'hide-column', 'group-by', 'source']) {
			const result = parseHeader(`#food | 🍜${name}`);
			expect(result.schema).toBeNull();
			expect(
				result.issues.some((issue) => issue.code === 'column-reserved'),
			).toBe(true);
		}
	});

	it('rejects whitespace in column names with a specific hint', () => {
		const result = parseHeader('#food | 💰Price (RM)');
		expect(result.schema).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'column-space')).toBe(
			true,
		);
		expect(
			result.issues.some((issue) => issue.message.key === 'schema.columnSpace'),
		).toBe(true);
	});

	it('rejects invalid characters', () => {
		const result = parseHeader('#food | 🍜Dish:Name');
		expect(result.schema).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'column-chars')).toBe(true);
	});

	it('rejects an icon-only column', () => {
		const result = parseHeader('#food | 🍜');
		expect(result.schema).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'column-name')).toBe(true);
	});

	it('returns no schema and no issues for an empty header', () => {
		const result = parseHeader('   ');
		expect(result.schema).toBeNull();
		expect(result.issues).toEqual([]);
	});
});

describe('buildSchemaMap', () => {
	const profile = (overrides: Partial<TagProfile>): TagProfile => ({
		id: 'p1',
		tag: 'food',
		header: '#food | 🍜Dish',
		trigger: 'food',
		snippet: '#food | 🍜',
		...overrides,
	});

	it('builds a map keyed by lowercase tag', () => {
		const result = buildSchemaMap([
			profile({ tag: 'Food', header: '#FOOD | 🍜Dish' }),
		]);
		expect(result.issues).toEqual([]);
		expect(result.schemas.get('food')?.tag).toBe('Food');
	});

	it('reports missing required profile fields', () => {
		const missingHeader = buildSchemaMap([profile({ header: '' })]);
		expect(missingHeader.issues.some((issue) => issue.code === 'profile-header-required')).toBe(
			true,
		);
		expect(missingHeader.schemas.size).toBe(0);

		const missingTrigger = buildSchemaMap([profile({ trigger: '' })]);
		expect(
			missingTrigger.issues.some((issue) => issue.code === 'profile-trigger-required'),
		).toBe(true);
		expect(missingTrigger.schemas.size).toBe(0);

		const missingSnippet = buildSchemaMap([profile({ snippet: '' })]);
		expect(
			missingSnippet.issues.some((issue) => issue.code === 'profile-snippet-required'),
		).toBe(true);
		expect(missingSnippet.schemas.size).toBe(0);

		const longTrigger = buildSchemaMap([
			profile({ trigger: 'a'.repeat(MAX_TRIGGER_LENGTH + 1) }),
		]);
		expect(
			longTrigger.issues.some((issue) => issue.code === 'profile-trigger-length'),
		).toBe(true);
		expect(longTrigger.schemas.size).toBe(0);
	});

	it('rejects a header tag mismatch', () => {
		const result = buildSchemaMap([
			profile({ tag: 'food', header: '#sight | 🏞️Name' }),
		]);
		expect(result.schemas.size).toBe(0);
		expect(result.issues.some((issue) => issue.code === 'profile-header-tag')).toBe(
			true,
		);
	});

	it('rejects duplicate tags', () => {
		const result = buildSchemaMap([
			profile({}),
			profile({ id: 'p2', tag: 'FOOD' }),
		]);
		expect(result.schemas.size).toBe(1);
		expect(result.issues.some((issue) => issue.code === 'profile-duplicate')).toBe(
			true,
		);
	});

	it('reports invalid headers', () => {
		const result = buildSchemaMap([profile({ header: '#food | 🍜' })]);
		expect(result.schemas.size).toBe(0);
		expect(result.issues.some((issue) => issue.code === 'column-name')).toBe(true);
	});
});
