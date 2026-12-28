import { t } from './i18n';
import { createProfileId, generateSnippetFromHeader } from './settings-model';
import type { TagProfile } from './types';

export const STARTER_PROFILE_TAG = 'expenses';
export const STARTER_PROFILE_TRIGGER = 'exp';

export function createStarterProfile(): TagProfile {
	const header = `#${STARTER_PROFILE_TAG} | ${t('starter.expenses.header')}`;
	return {
		id: createProfileId(),
		tag: STARTER_PROFILE_TAG,
		header,
		trigger: STARTER_PROFILE_TRIGGER,
		snippet: generateSnippetFromHeader(header) ?? undefined,
	};
}
