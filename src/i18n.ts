import { getLanguage, moment } from 'obsidian';
import { normalizeLocale, translate } from './i18n-core';
import type { Locale, TranslationKey } from './i18n-core';

let cachedLocale: Locale | null = null;

function currentLocale(): string {
	try {
		if (typeof getLanguage === 'function') {
			const language = getLanguage();
			if (language.length > 0) {
				return language;
			}
		}
	} catch {
		// Fall back to moment below.
	}
	try {
		return moment.locale();
	} catch {
		return 'en';
	}
}

export function getLocale(): Locale {
	if (cachedLocale === null) {
		cachedLocale = normalizeLocale(currentLocale());
	}
	return cachedLocale;
}

export function t(
	key: TranslationKey,
	params?: Record<string, string | number>,
): string {
	return translate(getLocale(), key, params);
}
