import { stripColumnIcon } from './text';
import type { ColumnDef, OneLineRecord } from './types';

const NUMERIC_PATTERN = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/;
const EMPTY_SUM_DISPLAY = '—';

interface ParsedNumber {
	sign: 1 | -1;
	digits: bigint;
	scale: number;
}

export interface IgnoredSumCell {
	record: OneLineRecord;
	raw: string;
}

export interface ColumnSummary {
	display: string;
	hasNumeric: boolean;
	ignored: IgnoredSumCell[];
}

export function summarizeColumn(
	records: readonly OneLineRecord[],
	column: ColumnDef,
): ColumnSummary {
	const values: ParsedNumber[] = [];
	const ignored: IgnoredSumCell[] = [];
	let scale = 0;

	for (const record of records) {
		const raw = record.cells[column.index] ?? '';
		if (raw.trim().length === 0) {
			continue;
		}
		const value = stripColumnIcon(raw, column.icon).trim();
		const parsed = parseNumeric(value);
		if (!parsed) {
			ignored.push({ record, raw });
			continue;
		}
		values.push(parsed);
		scale = Math.max(scale, parsed.scale);
	}

	if (values.length === 0) {
		return { display: EMPTY_SUM_DISPLAY, hasNumeric: false, ignored };
	}

	let total = 0n;
	for (const value of values) {
		const scaled = value.digits * 10n ** BigInt(scale - value.scale);
		total += value.sign === -1 ? -scaled : scaled;
	}
	return {
		display: formatScaled(total, scale),
		hasNumeric: true,
		ignored,
	};
}

function parseNumeric(value: string): ParsedNumber | null {
	const match = NUMERIC_PATTERN.exec(value);
	if (!match) {
		return null;
	}
	const sign = match[1] === '-' ? -1 : 1;
	const integer = match[2] ?? '0';
	const fraction = match[3] ?? match[4] ?? '';
	return {
		sign,
		digits: BigInt(`${integer}${fraction}`),
		scale: fraction.length,
	};
}

function formatScaled(total: bigint, scale: number): string {
	const negative = total < 0n;
	let digits = (negative ? -total : total).toString();
	if (scale > 0) {
		digits = digits.padStart(scale + 1, '0');
		const integer = digits.slice(0, -scale);
		const fraction = digits.slice(-scale).replace(/0+$/u, '');
		digits = fraction.length > 0 ? `${integer}.${fraction}` : integer;
	}
	return negative && digits !== '0' ? `-${digits}` : digits;
}
