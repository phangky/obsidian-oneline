import type {
	OneLineQuery,
	OneLineRecord,
	QueryCondition,
} from './types';

export function filterRecords(
	records: readonly OneLineRecord[],
	query: OneLineQuery,
): OneLineRecord[] {
	const tag = query.tag.toLowerCase();
	return records.filter(
		(record) =>
			record.tag.toLowerCase() === tag &&
			recordMatchesConditions(record, query.conditions),
	);
}

export function filterRecordsByText(
	records: readonly OneLineRecord[],
	search: string,
): OneLineRecord[] {
	const terms = search
		.trim()
		.toLowerCase()
		.split(/\s+/)
		.filter((term) => term.length > 0);
	if (terms.length === 0) {
		return [...records];
	}
	return records.filter((record) =>
		terms.every((term) =>
			record.cells.some((cell) => cell.toLowerCase().includes(term)),
		),
	);
}

function recordMatchesConditions(
	record: OneLineRecord,
	conditions: readonly QueryCondition[],
): boolean {
	for (const condition of conditions) {
		if (condition.negated && conditionMatches(record, condition)) {
			return false;
		}
	}

	const columns = new Map<number, QueryCondition[]>();
	for (const condition of conditions) {
		if (condition.negated) {
			continue;
		}
		if (condition.kind === 'bare') {
			if (!conditionMatches(record, condition)) {
				return false;
			}
			continue;
		}
		if (condition.columnIndex === null) {
			continue;
		}
		const group = columns.get(condition.columnIndex);
		if (group) {
			group.push(condition);
		} else {
			columns.set(condition.columnIndex, [condition]);
		}
	}

	for (const group of columns.values()) {
		if (!group.some((condition) => conditionMatches(record, condition))) {
			return false;
		}
	}

	return true;
}

function conditionMatches(
	record: OneLineRecord,
	condition: QueryCondition,
): boolean {
	const needle = condition.value.toLowerCase();
	if (condition.kind === 'bare') {
		return record.cells.some((cell) => cell.toLowerCase().includes(needle));
	}
	const cell =
		condition.columnIndex === null
			? ''
			: (record.cells[condition.columnIndex] ?? '');
	return cell.toLowerCase().includes(needle);
}
