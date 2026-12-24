import { describe, expect, it } from 'vitest';
import { formatQueryTitle, parseQuery } from './query';
import { buildSchemaMap } from './schema';
import type { QueryParseResult, TagProfile } from './types';

const profiles: TagProfile[] = [
	{
		id: 'p1',
		tag: 'food',
		header: '#food | 🍜Dish | 🌆City | 💰Price | 👤People | ⭐Rating',
		trigger: 'food',
		snippet: '#food | 🍜',
	},
];

const schemaResult = buildSchemaMap(profiles);
if (schemaResult.issues.length > 0) {
	throw new Error(schemaResult.issues.map((issue) => issue.message.key).join('; '));
}
const schemas = schemaResult.schemas;

function queryOf(source: string, defaultPerPage = 20): QueryParseResult {
	const result = parseQuery(source, schemas, defaultPerPage);
	if (!result.query) {
		throw new Error(result.issues.map((issue) => issue.message.key).join('; '));
	}
	return result;
}

function titleOf(source: string, defaultPerPage = 20): string {
	const result = queryOf(source, defaultPerPage);
	if (!result.query) {
		throw new Error('expected a query');
	}
	return formatQueryTitle(result.query);
}

describe('parseQuery', () => {
	it('parses a tag with no conditions', () => {
		const { query } = queryOf('#food');
		expect(query?.tag).toBe('food');
		expect(query?.conditions).toEqual([]);
		expect(query?.perPage).toBe(20);
	});

	it('parses a column condition', () => {
		const { query } = queryOf('#food city:Kuching');
		expect(query?.conditions).toHaveLength(1);
		expect(query?.conditions.at(0)).toMatchObject({
			kind: 'column',
			value: 'Kuching',
			negated: false,
			columnIndex: 1,
			columnName: 'City',
		});
	});

	it('treats full-width colons like ASCII colons', () => {
		const { query } = queryOf('#food city：Kuching');
		expect(query?.conditions.at(0)).toMatchObject({
			columnName: 'City',
			value: 'Kuching',
		});
	});

	it('parses quoted values with spaces', () => {
		const { query } = queryOf('#food city:"Kuching city center"');
		expect(query?.conditions.at(0)).toMatchObject({
			kind: 'column',
			value: 'Kuching city center',
		});
	});

	it('parses a quoted bare word', () => {
		const { query } = queryOf('#food "Kuching city center"');
		expect(query?.conditions.at(0)).toMatchObject({
			kind: 'bare',
			value: 'Kuching city center',
		});
	});

	it('keeps colons inside quoted values', () => {
		const { query } = queryOf('#food "a:b"');
		expect(query?.conditions.at(0)).toMatchObject({
			kind: 'bare',
			value: 'a:b',
		});
	});

	it('keeps spaces inside wikilink values', () => {
		const { query } = queryOf('#food city:[[Kuching city center]]');
		expect(query?.conditions).toHaveLength(1);
		expect(query?.conditions.at(0)).toMatchObject({
			kind: 'column',
			columnName: 'City',
			value: '[[Kuching city center]]',
		});
	});

	it('keeps spaces inside bare wikilinks and aliases', () => {
		const bare = queryOf('#food [[Kuching city center]]');
		expect(bare.query?.conditions.at(0)).toMatchObject({
			kind: 'bare',
			value: '[[Kuching city center]]',
		});

		const alias = queryOf('#food city:[[Kuching city center|Kuching]]');
		expect(alias.query?.conditions.at(0)).toMatchObject({
			kind: 'column',
			value: '[[Kuching city center|Kuching]]',
		});
	});

	it('ignores colons inside wikilinks', () => {
		const { query } = queryOf('#food [[Kuching:city]]');
		expect(query?.conditions.at(0)).toMatchObject({
			kind: 'bare',
			value: '[[Kuching:city]]',
		});
	});

	it('still splits conditions outside wikilinks', () => {
		const { query } = queryOf(
			'#food city:[[Kuching city center]] dish:Laksa',
		);
		expect(query?.conditions).toHaveLength(2);
		expect(query?.conditions.at(1)).toMatchObject({
			columnName: 'Dish',
			value: 'Laksa',
		});
	});

	it('treats an unclosed wikilink as ordinary text', () => {
		const { query } = queryOf('#food city:[[Kuching city');
		expect(query?.conditions).toHaveLength(2);
	});

	it('parses negation', () => {
		const { query } = queryOf('#food -city:Laksa -Kuching');
		expect(query?.conditions.at(0)).toMatchObject({
			kind: 'column',
			value: 'Laksa',
			negated: true,
		});
		expect(query?.conditions.at(1)).toMatchObject({
			kind: 'bare',
			value: 'Kuching',
			negated: true,
		});
	});

	it('splits on the first colon only', () => {
		const { query } = queryOf('#food dish:Kolomee:Special');
		expect(query?.conditions.at(0)).toMatchObject({
			kind: 'column',
			columnName: 'Dish',
			value: 'Kolomee:Special',
		});
	});

	it('parses per-page and clamps it', () => {
		expect(queryOf('#food per-page:50').query?.perPage).toBe(50);
		expect(queryOf('#food per-page:999').query?.perPage).toBe(200);
		expect(queryOf('#food per-page：50').query?.perPage).toBe(50);
	});

	it('reports invalid per-page values and keeps the default', () => {
		const result = queryOf('#food per-page:0');
		expect(result.query?.perPage).toBe(20);
		expect(result.issues.some((issue) => issue.code === 'query-per')).toBe(
			true,
		);

		const bad = queryOf('#food per-page:abc');
		expect(bad.query?.perPage).toBe(20);
		expect(bad.issues.some((issue) => issue.code === 'query-per')).toBe(true);
	});

	it('no longer treats per as a page-size option', () => {
		const result = queryOf('#food per:50');
		expect(result.query?.perPage).toBe(20);
		expect(result.issues.some((issue) => issue.code === 'query-column')).toBe(
			true,
		);
	});

	it('uses a custom default page size', () => {
		expect(queryOf('#food', 50).query?.perPage).toBe(50);
	});

	it('skips unknown columns with a warning', () => {
		const result = queryOf('#food town:Kuching');
		expect(result.query?.conditions).toEqual([]);
		expect(result.issues.some((issue) => issue.code === 'query-column')).toBe(
			true,
		);
	});

	it('rejects a missing tag', () => {
		const result = parseQuery('city:Kuching', schemas, 20);
		expect(result.query).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'query-tag')).toBe(
			true,
		);
	});

	it('rejects an unknown tag', () => {
		const result = parseQuery('#sight', schemas, 20);
		expect(result.query).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'query-tag-unknown')).toBe(
			true,
		);
	});

	it('rejects an empty query', () => {
		const result = parseQuery('   ', schemas, 20);
		expect(result.query).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'query-empty')).toBe(
			true,
		);
	});

	it('combines non-empty lines as spaces', () => {
		const result = queryOf(
			'#food\ncity:Kuching\n\n dish:Laksa\nper-page:15',
		);
		expect(result.query?.conditions.map((condition) => condition.columnName)).toEqual([
			'City',
			'Dish',
		]);
		expect(result.query?.perPage).toBe(15);
	});

	it('rejects a second tag', () => {
		const result = parseQuery('#food\n#drink\ncity:Kuching', schemas, 20);
		expect(result.query).toBeNull();
		expect(result.issues.some((issue) => issue.code === 'query-extra-tag')).toBe(
			true,
		);
	});

	it('matches column names case-insensitively', () => {
		const { query } = queryOf('#food CITY:Kuching');
		expect(query?.conditions.at(0)).toMatchObject({
			columnName: 'City',
			columnIndex: 1,
		});
	});

	it('handles full-width spaces between tokens', () => {
		const { query } = queryOf('#food　city:Kuching');
		expect(query?.conditions).toHaveLength(1);
	});

	it('preserves condition order', () => {
		const { query } = queryOf('#food city:Kuching dish:Laksa');
		expect(query?.conditions.map((condition) => condition.columnName)).toEqual([
			'City',
			'Dish',
		]);
	});

	it('parses hide-column by name', () => {
		const { query } = queryOf('#food hide-column:price');
		expect(query?.hiddenColumnIndexes).toEqual([2]);
		expect(query?.conditions).toEqual([]);
	});

	it('parses multiple hide-column values with commas and repetition', () => {
		expect(
			queryOf('#food hide-column:Price,Rating').query?.hiddenColumnIndexes,
		).toEqual([2, 4]);
		expect(
			queryOf('#food hide-column:Price，Rating').query?.hiddenColumnIndexes,
		).toEqual([2, 4]);
		expect(
			queryOf('#food hide-column:Price hide-column:Rating').query
				?.hiddenColumnIndexes,
		).toEqual([2, 4]);
	});

	it('deduplicates hide-column values and combines with conditions', () => {
		const { query } = queryOf(
			'#food city:Kuching hide-column:Price,price per-page:15',
		);
		expect(query?.conditions).toHaveLength(1);
		expect(query?.perPage).toBe(15);
		expect(query?.hiddenColumnIndexes).toEqual([2]);
	});

	it('warns about unknown hide-column values but keeps valid ones', () => {
		const result = queryOf('#food hide-column:Price,Unknown');
		expect(result.query?.hiddenColumnIndexes).toEqual([2]);
		expect(result.issues.some((issue) => issue.code === 'query-hide-column')).toBe(
			true,
		);
	});

	it('warns about empty and negated hide-column directives', () => {
		const empty = queryOf('#food hide-column:');
		expect(empty.query?.hiddenColumnIndexes).toEqual([]);
		expect(
			empty.issues.some((issue) => issue.message.key === 'query.hideColumnNoValue'),
		).toBe(true);

		const negated = queryOf('#food -hide-column:Price');
		expect(negated.query?.hiddenColumnIndexes).toEqual([]);
		expect(
			negated.issues.some(
				(issue) => issue.message.key === 'query.hideColumnNegated',
			),
		).toBe(true);
	});

	it('omits hide-column from the query title', () => {
		expect(titleOf('#food hide-column:Price city:Kuching')).toBe(
			'#food · City:Kuching',
		);
	});

	it('parses group-by by name case-insensitively', () => {
		expect(queryOf('#food group-by:city').query?.groupBy).toBe(1);
		expect(queryOf('#food group-by:source').query?.groupBy).toBe('source');
	});

	it('warns about invalid group-by values and keeps the query usable', () => {
		const empty = queryOf('#food group-by:');
		expect(empty.query?.groupBy).toBeNull();
		expect(
			empty.issues.some((issue) => issue.message.key === 'query.groupByNoValue'),
		).toBe(true);

		const negated = queryOf('#food -group-by:City');
		expect(negated.query?.groupBy).toBeNull();
		expect(
			negated.issues.some(
				(issue) => issue.message.key === 'query.groupByNegated',
			),
		).toBe(true);

		const unknown = queryOf('#food group-by:Town');
		expect(unknown.query?.groupBy).toBeNull();
		expect(
			unknown.issues.some(
				(issue) => issue.message.key === 'query.groupByUnknown',
			),
		).toBe(true);
	});

	it('uses only the first group-by and warns about repeats', () => {
		const result = queryOf('#food group-by:City group-by:Price');
		expect(result.query?.groupBy).toBe(1);
		expect(
			result.issues.some((issue) => issue.message.key === 'query.groupByMultiple'),
		).toBe(true);
	});

	it('keeps the group-by column visible when hide-column targets it', () => {
		const result = queryOf('#food group-by:Price hide-column:Price');
		expect(result.query?.groupBy).toBe(2);
		expect(result.query?.hiddenColumnIndexes).toEqual([]);
		expect(
			result.issues.some((issue) => issue.message.key === 'query.groupByHidden'),
		).toBe(true);
	});

	it('warns when the group-by column also has :sum', () => {
		const sumSchemas = buildSchemaMap([
			{
				...profiles[0]!,
				header:
					'#food | 🍜Dish | 🌆City | 💰Price:right:sum | 👤People | ⭐Rating',
			},
		]).schemas;
		const result = parseQuery('#food group-by:Price', sumSchemas);
		expect(result.query?.groupBy).toBe(2);
		const issue = result.issues.find(
			(candidate) => candidate.message.key === 'query.groupBySumConflict',
		);
		expect(issue?.message.params).toEqual({ column: 'Price' });

		const otherColumn = parseQuery('#food group-by:City', sumSchemas);
		expect(
			otherColumn.issues.some(
				(candidate) => candidate.message.key === 'query.groupBySumConflict',
			),
		).toBe(false);
	});

	it('omits group-by from the query title', () => {
		expect(titleOf('#food group-by:Dish city:Kuching')).toBe(
			'#food · City:Kuching',
		);
	});
});

describe('formatQueryTitle', () => {
	it('shows the tag and conditions', () => {
		expect(titleOf('#food')).toBe('#food');
		expect(titleOf('#food city:Kuching 古晋 -dish:Laksa')).toBe(
			'#food · City:Kuching · 古晋 · -Dish:Laksa',
		);
	});

	it('quotes values with spaces', () => {
		expect(titleOf('#food city:"Kuching city center"')).toBe(
			'#food · City:"Kuching city center"',
		);
		expect(titleOf('#food "Kuching city center"')).toBe(
			'#food · "Kuching city center"',
		);
		expect(titleOf('#food city:[[Kuching city center]]')).toBe(
			'#food · City:[[Kuching city center]]',
		);
	});

	it('omits per-page', () => {
		expect(titleOf('#food per-page:2')).toBe('#food');
	});
});
