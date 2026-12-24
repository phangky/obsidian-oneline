import { describe, expect, it } from 'vitest';
import { MAX_TRIGGER_LENGTH } from './constants';
import {
	buildProfileValue,
	CURSOR_MARKER,
	clampRowsPerPage,
	createProfileId,
	generateSnippetFromHeader,
	isHeaderStyle,
	isScopeMode,
	isSourceColumn,
	isSourceLabel,
	isSourceStyle,
	isTitleStyle,
	isValidPrefix,
	normalizeSettings,
	rowsPerPageOptions,
	stripRecordTag,
	validatePrefix,
	validateProfile,
} from './settings-model';
import type { TagProfile } from './types';

const base: TagProfile = {
	id: 'p1',
	tag: 'food',
	header: '#food | 🍜Dish | 🌆City',
	trigger: 'food',
	snippet: `#food | 🍜${CURSOR_MARKER} | 🌆`,
};

describe('normalizeSettings', () => {
	it('returns defaults for missing data', () => {
		const settings = normalizeSettings(null);
		expect(settings.prefix).toBe(';');
		expect(settings.autoExpand).toBe(true);
		expect(settings.hideCellIcons).toBe(false);
		expect(settings.titleStyle).toBe('chips');
		expect(settings.headerStyle).toBe('continuous');
		expect(settings.sourceColumn).toBe('first');
		expect(settings.sourceLabel).toBe('title');
		expect(settings.sourceHeader).toBe('');
		expect(settings.sourceStyle).toBe('truncate');
		expect(settings.totalRowStyle).toBe('bold');
		expect(settings.groupEmptyLabel).toBe('');
		expect(settings.groupRepeatLabel).toBe('.');
		expect(settings.rowsPerPage).toBe(20);
		expect(settings.profiles).toEqual([]);
		expect(settings.scanMode).toBe('all');
		expect(settings.scopeFolders).toEqual([]);
	});

	it('falls back to the default for a blank prefix', () => {
		expect(normalizeSettings({ prefix: '   ' }).prefix).toBe(';');
	});

	it('falls back to the default for an unsafe prefix', () => {
		expect(normalizeSettings({ prefix: 'ab' }).prefix).toBe(';');
		expect(normalizeSettings({ prefix: '#' }).prefix).toBe(';');
	});

	it('maps the old showTableTitle=false to off', () => {
		expect(normalizeSettings({ showTableTitle: false }).titleStyle).toBe('off');
	});

	it('normalizes values and profiles', () => {
		const settings = normalizeSettings({
			prefix: '::',
			autoExpand: false,
			hideCellIcons: true,
			titleStyle: 'inline',
			headerStyle: 'segmented',
			sourceColumn: 'hidden',
			sourceLabel: 'icon',
			sourceHeader: '  🔗 来源  ',
			sourceStyle: 'wrap',
			totalRowStyle: 'bold',
			rowsPerPage: 999,
			scanMode: 'exclude',
			scopeFolders: ['/Archive/'],
			profiles: [
				{
					tag: ' food ',
					header: '#food | 🍜Dish',
					trigger: 'food',
					snippet: 'x',
				},
			],
		});
		expect(settings.prefix).toBe(':');
		expect(settings.autoExpand).toBe(false);
		expect(settings.hideCellIcons).toBe(true);
		expect(settings.titleStyle).toBe('inline');
		expect(settings.headerStyle).toBe('segmented');
		expect(settings.sourceColumn).toBe('hidden');
		expect(settings.sourceLabel).toBe('icon');
		expect(settings.sourceHeader).toBe('🔗 来源');
		expect(settings.sourceStyle).toBe('wrap');
		expect(settings.totalRowStyle).toBe('bold');
		expect(settings.rowsPerPage).toBe(200);
		expect(settings.scanMode).toBe('exclude');
		expect(settings.scopeFolders).toEqual(['Archive']);
		const profile = settings.profiles.at(0);
		expect(profile?.tag).toBe('food');
		expect(profile?.id.length).toBeGreaterThan(0);
		expect(profile?.trigger).toBe('food');
		expect(profile?.snippet).toBe('x');
	});

	it('normalizes grouping labels and falls back to defaults', () => {
		expect(
			normalizeSettings({
				groupEmptyLabel: '  💠  ',
				groupRepeatLabel: '  〃  ',
			}),
		).toMatchObject({
			groupEmptyLabel: '💠',
			groupRepeatLabel: '〃',
		});
		expect(
			normalizeSettings({
				groupEmptyLabel: '   ',
				groupRepeatLabel: '   ',
			}),
		).toMatchObject({
			groupEmptyLabel: '',
			groupRepeatLabel: '.',
		});
		expect(
			Array.from(
				normalizeSettings({ groupEmptyLabel: '💠'.repeat(25) }).groupEmptyLabel,
			),
		).toHaveLength(20);
	});
});

describe('createProfileId', () => {
	it('creates non-empty unique ids', () => {
		const first = createProfileId();
		const second = createProfileId();
		expect(first.length).toBeGreaterThan(0);
		expect(second).not.toBe(first);
	});
});

describe('clampRowsPerPage', () => {
	it('clamps to 1-200', () => {
		expect(clampRowsPerPage(0)).toBe(1);
		expect(clampRowsPerPage(999)).toBe(200);
		expect(clampRowsPerPage(Number.NaN)).toBe(20);
	});
});

describe('rowsPerPageOptions', () => {
	it('returns sorted presets and keeps a custom current value', () => {
		expect(rowsPerPageOptions(20)).toEqual([10, 20, 30, 50, 100, 200]);
		expect(rowsPerPageOptions(25)).toEqual([
			10, 20, 25, 30, 50, 100, 200,
		]);
	});
});

describe('isTitleStyle', () => {
	it('accepts the known styles', () => {
		expect(isTitleStyle('off')).toBe(true);
		expect(isTitleStyle('chips')).toBe(true);
		expect(isTitleStyle('inline')).toBe(true);
		expect(isTitleStyle('two-line')).toBe(true);
		expect(isTitleStyle('other')).toBe(false);
		expect(isTitleStyle(null)).toBe(false);
	});
});

describe('isHeaderStyle', () => {
	it('accepts the known styles', () => {
		expect(isHeaderStyle('continuous')).toBe(true);
		expect(isHeaderStyle('segmented')).toBe(true);
		expect(isHeaderStyle('minimal')).toBe(true);
		expect(isHeaderStyle('plain')).toBe(true);
		expect(isHeaderStyle('other')).toBe(false);
		expect(isHeaderStyle(null)).toBe(false);
	});
});

describe('isSourceStyle', () => {
	it('accepts the known styles', () => {
		expect(isSourceStyle('truncate')).toBe(true);
		expect(isSourceStyle('wrap')).toBe(true);
		expect(isSourceStyle('full')).toBe(true);
		expect(isSourceStyle('other')).toBe(false);
		expect(isSourceStyle(null)).toBe(false);
	});
});

describe('isSourceColumn', () => {
	it('accepts the known positions', () => {
		expect(isSourceColumn('hidden')).toBe(true);
		expect(isSourceColumn('first')).toBe(true);
		expect(isSourceColumn('last')).toBe(true);
		expect(isSourceColumn('other')).toBe(false);
		expect(isSourceColumn(null)).toBe(false);
	});
});

describe('isSourceLabel', () => {
	it('accepts the known labels', () => {
		expect(isSourceLabel('title')).toBe(true);
		expect(isSourceLabel('icon')).toBe(true);
		expect(isSourceLabel('other')).toBe(false);
		expect(isSourceLabel(null)).toBe(false);
	});
});

describe('scope migration', () => {
	it('prefers include folders when both old lists exist', () => {
		const settings = normalizeSettings({
			includeFolders: [' Food ', ''],
			excludeFolders: ['Archive'],
		});
		expect(settings.scanMode).toBe('include');
		expect(settings.scopeFolders).toEqual(['Food']);
	});

	it('migrates exclude folders', () => {
		const settings = normalizeSettings({ excludeFolders: ['Archive'] });
		expect(settings.scanMode).toBe('exclude');
		expect(settings.scopeFolders).toEqual(['Archive']);
	});

	it('keeps new scope settings and normalizes paths', () => {
		const settings = normalizeSettings({
			scanMode: 'exclude',
			scopeFolders: ['/Archive/', 'archive', 'Food\\Recipes'],
		});
		expect(settings.scanMode).toBe('exclude');
		expect(settings.scopeFolders).toEqual(['Archive', 'Food/Recipes']);
	});
});

describe('isScopeMode', () => {
	it('accepts the known modes', () => {
		expect(isScopeMode('all')).toBe(true);
		expect(isScopeMode('include')).toBe(true);
		expect(isScopeMode('exclude')).toBe(true);
		expect(isScopeMode('other')).toBe(false);
		expect(isScopeMode(null)).toBe(false);
	});
});

describe('isValidPrefix', () => {
	it('accepts safe single symbols', () => {
		expect(isValidPrefix(';')).toBe(true);
		expect(isValidPrefix(':')).toBe(true);
		expect(isValidPrefix('/')).toBe(true);
		expect(isValidPrefix('@')).toBe(true);
	});

	it('rejects unsafe or multi-character prefixes', () => {
		expect(isValidPrefix('a')).toBe(false);
		expect(isValidPrefix('1')).toBe(false);
		expect(isValidPrefix(' ')).toBe(false);
		expect(isValidPrefix('#')).toBe(false);
		expect(isValidPrefix('|')).toBe(false);
		expect(isValidPrefix('`')).toBe(false);
		expect(isValidPrefix(';;')).toBe(false);
		expect(isValidPrefix('')).toBe(false);
	});
});

describe('validatePrefix', () => {
	it('accepts a safe symbol not used by triggers', () => {
		expect(validatePrefix(';', [base])).toBeNull();
	});

	it('rejects empty or unsafe prefixes', () => {
		expect(validatePrefix('', [])?.key).toBe('settings.prefix.empty');
		expect(validatePrefix('a', [])?.key).toBe('settings.prefix.invalid');
	});

	it('rejects a prefix used inside a trigger', () => {
		expect(
			validatePrefix(':', [{ ...base, trigger: ':food' }])?.key,
		).toBe('settings.prefix.inTrigger');
	});
});

describe('generateSnippetFromHeader', () => {
	it('uses icons and puts the cursor in the first field', () => {
		expect(generateSnippetFromHeader('#food | 🍜Dish | 📍Place')).toBe(
			`#food | 🍜${CURSOR_MARKER} | 📍`,
		);
	});

	it('leaves columns without icons empty', () => {
		expect(generateSnippetFromHeader('#food | 🍜Dish | Notes')).toBe(
			`#food | 🍜${CURSOR_MARKER} | `,
		);
	});

	it('handles a header with only a no-icon column', () => {
		expect(generateSnippetFromHeader('#food | Notes')).toBe(
			`#food | ${CURSOR_MARKER}`,
		);
	});

	it('returns null for an invalid header', () => {
		expect(generateSnippetFromHeader('#food | 🍜')).toBeNull();
	});
});

describe('stripRecordTag', () => {
	it('removes a leading tag and pipe', () => {
		expect(stripRecordTag('#food | 🍜Dish | 🌆City')).toBe('🍜Dish | 🌆City');
		expect(stripRecordTag('#美食｜🍜哥罗面')).toBe('🍜哥罗面');
		expect(stripRecordTag('🍜Dish')).toBe('🍜Dish');
		expect(stripRecordTag('')).toBe('');
	});
});

describe('buildProfileValue', () => {
	it('prepends the tag to fields', () => {
		expect(buildProfileValue('food', '🍜Dish | 🌆City')).toBe(
			'#food | 🍜Dish | 🌆City',
		);
	});

	it('replaces an existing tag', () => {
		expect(buildProfileValue('food', '#other | 🍜Dish')).toBe(
			'#food | 🍜Dish',
		);
	});

	it('returns empty for empty fields or tag', () => {
		expect(buildProfileValue('food', '   ')).toBe('');
		expect(buildProfileValue('', '🍜Dish')).toBe('');
	});
});

describe('validateProfile', () => {
	it('accepts a valid profile', () => {
		const result = validateProfile(base, [base], ';');
		expect(result.errors).toEqual([]);
		expect(result.warnings).toEqual([]);
	});

	it('requires a tag', () => {
		const result = validateProfile({ ...base, tag: '' }, [base], ';');
		expect(
			result.errors.some((error) => error.key === 'validation.tagRequired'),
		).toBe(true);
	});

	it('rejects duplicate tags', () => {
		const result = validateProfile({ ...base, id: 'p2' }, [base], ';');
		expect(
			result.errors.some((error) => error.key === 'validation.tagDuplicate'),
		).toBe(true);
	});

	it('rejects duplicate triggers', () => {
		const result = validateProfile(
			{
				...base,
				id: 'p2',
				tag: 'sight',
				header: '#sight | 🏞️Name',
				trigger: 'food',
				snippet: '#sight | 🏞️Name',
			},
			[base],
			';',
		);
		expect(
			result.errors.some(
				(error) => error.key === 'validation.triggerDuplicate',
			),
		).toBe(true);
	});

	it('requires an insert template when a trigger is set', () => {
		const result = validateProfile(
			{ ...base, snippet: undefined },
			[base],
			';',
		);
		expect(
			result.errors.some(
				(error) => error.key === 'validation.snippetRequired',
			),
		).toBe(true);
	});

	it('requires a header, trigger, and insert template', () => {
		const missingHeader = validateProfile(
			{ ...base, header: '' },
			[base],
			';',
		);
		expect(
			missingHeader.errors.some(
				(error) => error.key === 'validation.headerRequired',
			),
		).toBe(true);

		const missingTrigger = validateProfile(
			{ ...base, trigger: undefined },
			[base],
			';',
		);
		expect(
			missingTrigger.errors.some(
				(error) => error.key === 'validation.triggerRequired',
			),
		).toBe(true);

		const missingSnippet = validateProfile(
			{ ...base, snippet: undefined },
			[base],
			';',
		);
		expect(
			missingSnippet.errors.some(
				(error) => error.key === 'validation.snippetRequired',
			),
		).toBe(true);
	});

	it('rejects trigger punctuation and the prefix character', () => {
		const spaces = validateProfile(
			{ ...base, trigger: 'a'.repeat(MAX_TRIGGER_LENGTH + 1) },
			[base],
			';',
		);
		expect(
			spaces.errors.some(
				(error) =>
					error.key === 'validation.triggerTooLong' &&
					error.params?.max === MAX_TRIGGER_LENGTH,
			),
		).toBe(true);

		const exact = validateProfile(
			{ ...base, trigger: 'a'.repeat(MAX_TRIGGER_LENGTH) },
			[base],
			';',
		);
		expect(
			exact.errors.some((error) => error.key === 'validation.triggerTooLong'),
		).toBe(false);

		const spaced = validateProfile(
			{ ...base, trigger: 'foo bar' },
			[base],
			';',
		);
		expect(
			spaced.errors.some(
				(error) => error.key === 'validation.triggerChars',
			),
		).toBe(true);

		const prefixed = validateProfile(
			{ ...base, trigger: 'f;oo' },
			[base],
			';',
		);
		expect(
			prefixed.errors.some(
				(error) => error.key === 'validation.triggerPrefix',
			),
		).toBe(true);
	});

	it('rejects a header tag mismatch', () => {
		const result = validateProfile(
			{ ...base, header: '#other | 🍜Dish' },
			[base],
			';',
		);
		expect(
			result.errors.some(
				(error) => error.key === 'validation.headerTagMismatch',
			),
		).toBe(true);
	});

	it('rejects invalid headers', () => {
		const result = validateProfile(
			{ ...base, header: '#food | 🍜' },
			[base],
			';',
		);
		expect(result.errors.length).toBeGreaterThan(0);
	});

	it('rejects more than one cursor marker', () => {
		const result = validateProfile(
			{
				...base,
				snippet: `#food | ${CURSOR_MARKER} | ${CURSOR_MARKER}`,
			},
			[base],
			';',
		);
		expect(
			result.errors.some(
				(error) => error.key === 'validation.cursorMultiple',
			),
		).toBe(true);
	});

	it('warns when the snippet field count differs from the header', () => {
		const result = validateProfile(
			{ ...base, snippet: '#food | 🍜x' },
			[base],
			';',
		);
		expect(
			result.warnings.some(
				(warning) => warning.key === 'validation.snippetColumns',
			),
		).toBe(true);
	});

	it('rejects a triggerless profile instead of warning', () => {
		const result = validateProfile(
			{ ...base, trigger: undefined },
			[base],
			';',
		);
		expect(
			result.errors.some(
				(error) => error.key === 'validation.triggerRequired',
			),
		).toBe(true);
		expect(
			result.warnings.some(
				(warning) => warning.key === 'validation.snippetNoTrigger',
			),
		).toBe(false);
	});

	it('warns when the snippet tag differs', () => {
		const result = validateProfile(
			{ ...base, snippet: '#other | a | b' },
			[base],
			';',
		);
		expect(
			result.warnings.some(
				(warning) => warning.key === 'validation.snippetTagMismatch',
			),
		).toBe(true);
	});
});
