import type { GroupByTarget, OneLineRecord } from './types';

export interface GroupedRecord {
	record: OneLineRecord;
	groupStart: boolean;
	groupValue: string;
}

interface GroupBucket {
	value: string;
	items: OneLineRecord[];
}

export function groupRecords(
	records: readonly OneLineRecord[],
	groupBy: GroupByTarget | null,
): GroupedRecord[] {
	if (groupBy === null) {
		return records.map((record) => ({
			record,
			groupStart: false,
			groupValue: '',
		}));
	}

	const groups = new Map<string, GroupBucket>();
	for (const record of records) {
		const value =
			groupBy === 'source'
				? record.sourcePath
				: (record.cells[groupBy] ?? '');
		const key =
			groupBy === 'source' ? value : value.trim().toLowerCase();
		let group = groups.get(key);
		if (!group) {
			group = { value, items: [] };
			groups.set(key, group);
		}
		group.items.push(record);
	}

	const grouped: GroupedRecord[] = [];
	for (const group of groups.values()) {
		group.items.forEach((record, index) => {
			grouped.push({
				record,
				groupStart: index === 0,
				groupValue: group.value,
			});
		});
	}
	return grouped;
}
