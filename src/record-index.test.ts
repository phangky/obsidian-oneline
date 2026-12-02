import { describe, expect, it } from 'vitest';
import { MAX_TRIGGER_LENGTH } from './constants';
import {
	RecordIndex,
	isPathIncluded,
	schemaSignature,
} from './record-index';
import { buildSchemaMap } from './schema';
import type { TagProfile } from './types';

const foodProfile: TagProfile = {
	id: 'p1',
	tag: 'food',
	header: '#food | 🍜Dish | 🌆City',
	trigger: 'food',
	snippet: '#food | 🍜',
};

function makeIndex(profiles: TagProfile[] = [foodProfile]): RecordIndex {
	const result = buildSchemaMap(profiles);
	if (result.issues.length > 0) {
		throw new Error(result.issues.map((issue) => issue.message.key).join('; '));
	}
	const index = new RecordIndex();
	index.setSchemas(result);
	return index;
}

describe('isPathIncluded', () => {
	it('includes everything in all mode', () => {
		expect(isPathIncluded('Food/a.md', [], 'all')).toBe(true);
	});

	it('includes only matching folders in include mode', () => {
		expect(isPathIncluded('Food/a.md', ['Food'], 'include')).toBe(true);
		expect(isPathIncluded('Food/Sub/a.md', ['food'], 'include')).toBe(true);
		expect(isPathIncluded('Foodstuff/a.md', ['Food'], 'include')).toBe(false);
		expect(isPathIncluded('Other/a.md', ['Food'], 'include')).toBe(false);
		expect(isPathIncluded('Food/a.md', [], 'include')).toBe(false);
	});

	it('excludes matching folders in exclude mode', () => {
		expect(
			isPathIncluded('Food/Archive/a.md', ['Food/Archive'], 'exclude'),
		).toBe(false);
		expect(isPathIncluded('Food/a.md', ['Food/Archive'], 'exclude')).toBe(true);
		expect(isPathIncluded('Food/a.md', [], 'exclude')).toBe(true);
	});

	it('normalizes slashes and casing', () => {
		expect(isPathIncluded('Food\\a.md', ['/Food/'], 'include')).toBe(true);
		expect(isPathIncluded('Food/a.md', ['FOOD'], 'exclude')).toBe(false);
	});
});

describe('schemaSignature', () => {
	const base: TagProfile = {
		id: 'p1',
		tag: 'food',
		header: '#food | 🍜Dish',
		trigger: 'food',
		snippet: 'x',
	};

	it('ignores trigger and snippet changes', () => {
		expect(schemaSignature([base])).toBe(
			schemaSignature([{ ...base, trigger: 'other', snippet: 'y' }]),
		);
	});

	it('changes when the header changes', () => {
		expect(schemaSignature([base])).not.toBe(
			schemaSignature([{ ...base, header: '#food | 🍜Name' }]),
		);
	});

	it('changes when a profile becomes complete or incomplete', () => {
		const incomplete: TagProfile = {
			id: 'p3',
			tag: 'drink',
			header: '#drink | 🥤Drink',
		};
		expect(schemaSignature([incomplete])).not.toBe(
			schemaSignature([
				{
					...incomplete,
					trigger: 'drink',
					snippet: '#drink | 🥤',
				},
			]),
		);

		const tooLong: TagProfile = {
			...base,
			id: 'p4',
			tag: 'long',
			trigger: 'a'.repeat(MAX_TRIGGER_LENGTH + 1),
		};
		expect(schemaSignature([tooLong])).not.toBe(schemaSignature([base]));
	});

	it('ignores profile order', () => {
		const sight: TagProfile = {
			id: 'p2',
			tag: 'sight',
			header: '#sight | 🏞️Name',
			trigger: 'sight',
			snippet: '#sight | 🏞️',
		};
		expect(schemaSignature([base, sight])).toBe(
			schemaSignature([sight, base]),
		);
	});
});

describe('RecordIndex', () => {
	it('indexes records for configured tags only', () => {
		const index = makeIndex();
		index.indexFile(
			'a.md',
			['#food | 🍜Kolomee | 🌆Kuching', '#sight | 🏞️Waterfront'].join(
				'\n',
			),
		);
		expect(index.getRecords('food')).toHaveLength(1);
		expect(index.getRecords('sight')).toHaveLength(0);
		expect(index.getRecordCount()).toBe(1);
	});

	it('filters tags case-insensitively', () => {
		const index = makeIndex();
		index.indexFile('a.md', '#FOOD | a | b');
		expect(index.getRecords('food')).toHaveLength(1);
		expect(index.getRecords('FOOD')).toHaveLength(1);
	});

	it('sorts by path and line', () => {
		const index = makeIndex();
		index.indexFile('b.md', '#food | b1 | x\n#food | b2 | x');
		index.indexFile('a.md', '#food | a1 | x');
		expect(index.getRecords().map((record) => `${record.sourcePath}:${record.line}`)).toEqual([
			'a.md:1',
			'b.md:1',
			'b.md:2',
		]);
	});

	it('skips code blocks and comments', () => {
		const index = makeIndex();
		index.indexFile(
			'a.md',
			[
				'#food | before | x',
				'```',
				'#food | inside | x',
				'```',
				'%%',
				'#food | inside comment | x',
				'%%',
				'#food | after | x',
			].join('\n'),
		);
		expect(index.getRecords().map((record) => record.cells.at(0))).toEqual([
			'before',
			'after',
		]);
	});

	it('replaces records when a file is re-indexed', () => {
		const index = makeIndex();
		index.indexFile('a.md', '#food | first | x');
		index.indexFile('a.md', '#food | second | x');
		const records = index.getRecords();
		expect(records).toHaveLength(1);
		expect(records.at(0)?.cells.at(0)).toBe('second');
	});

	it('removes files and clears all records', () => {
		const index = makeIndex();
		index.indexFile('a.md', '#food | a | x');
		expect(index.removeFile('a.md')).toBe(true);
		expect(index.removeFile('a.md')).toBe(false);
		expect(index.getRecordCount()).toBe(0);

		index.indexFile('b.md', '#food | b | x');
		index.clear();
		expect(index.getRecordCount()).toBe(0);
		expect(index.hasFile('b.md')).toBe(false);
	});

	it('collects column mismatch warnings', () => {
		const index = makeIndex();
		index.indexFile('a.md', '#food | only-one-cell');
		expect(index.getIssues().some((issue) => issue.code === 'column-mismatch')).toBe(
			true,
		);
	});

	it('filters file issues by tag', () => {
		const index = makeIndex();
		index.indexFile('a.md', '#food | only-one-cell');
		index.indexFile('b.md', '#food | a | b');
		expect(index.getIssuesForTag('FOOD')).toHaveLength(1);
		expect(index.getIssuesForTag('sight')).toHaveLength(0);
	});

	it('collects schema issues', () => {
		const index = new RecordIndex();
		const result = buildSchemaMap([
			{ id: 'bad', tag: 'food', header: '#food | 🍜' },
		]);
		index.setSchemas(result);
		expect(index.getSchemaIssues().some((issue) => issue.code === 'column-name')).toBe(
			true,
		);
		expect(index.getIssues()).toHaveLength(result.issues.length);
	});
});
