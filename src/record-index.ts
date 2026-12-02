import { parseRecordLine } from './parser';
import { MAX_TRIGGER_LENGTH, triggerLength } from './constants';
import type {
	OneLineIssue,
	OneLineRecord,
	SchemaMapResult,
	ScopeMode,
	TagProfile,
	TagSchema,
} from './types';
import { collectCandidateLines } from './text';

export interface IndexFileResult {
	records: OneLineRecord[];
	issues: OneLineIssue[];
}

export class RecordIndex {
	private schemas = new Map<string, TagSchema>();
	private schemaIssues: OneLineIssue[] = [];
	private recordsByPath = new Map<string, OneLineRecord[]>();
	private issuesByPath = new Map<string, OneLineIssue[]>();

	setSchemas(result: SchemaMapResult): void {
		this.schemas = new Map(result.schemas);
		this.schemaIssues = [...result.issues];
	}

	getSchemas(): ReadonlyMap<string, TagSchema> {
		return this.schemas;
	}

	indexFile(sourcePath: string, content: string): IndexFileResult {
		const records: OneLineRecord[] = [];
		const issues: OneLineIssue[] = [];

		if (this.schemas.size > 0) {
			for (const candidate of collectCandidateLines(content)) {
				const result = parseRecordLine(
					candidate.text,
					sourcePath,
					candidate.line,
					this.schemas,
				);
				if (result.record) {
					records.push(result.record);
				}
				if (result.issues.length > 0) {
					issues.push(...result.issues);
				}
			}
		}

		this.recordsByPath.set(sourcePath, records);
		this.issuesByPath.set(sourcePath, issues);
		return { records, issues };
	}

	removeFile(sourcePath: string): boolean {
		const existed = this.recordsByPath.delete(sourcePath);
		this.issuesByPath.delete(sourcePath);
		return existed;
	}

	clear(): void {
		this.recordsByPath.clear();
		this.issuesByPath.clear();
	}

	hasFile(sourcePath: string): boolean {
		return this.recordsByPath.has(sourcePath);
	}

	getRecords(tag?: string): OneLineRecord[] {
		const wanted = tag?.toLowerCase();
		const records: OneLineRecord[] = [];
		for (const fileRecords of this.recordsByPath.values()) {
			for (const record of fileRecords) {
				if (wanted === undefined || record.tag.toLowerCase() === wanted) {
					records.push(record);
				}
			}
		}
		records.sort(compareRecords);
		return records;
	}

	getRecordCount(): number {
		let count = 0;
		for (const fileRecords of this.recordsByPath.values()) {
			count += fileRecords.length;
		}
		return count;
	}

	getIssues(): OneLineIssue[] {
		const issues = [...this.schemaIssues];
		const paths = [...this.issuesByPath.keys()].sort((a, b) => a.localeCompare(b));
		for (const path of paths) {
			const fileIssues = this.issuesByPath.get(path);
			if (fileIssues && fileIssues.length > 0) {
				issues.push(...fileIssues);
			}
		}
		return issues;
	}

	getIssuesForTag(tag: string): OneLineIssue[] {
		const wanted = tag.toLowerCase();
		const issues: OneLineIssue[] = [];
		for (const fileIssues of this.issuesByPath.values()) {
			for (const issue of fileIssues) {
				if (issue.tag?.toLowerCase() === wanted) {
					issues.push(issue);
				}
			}
		}
		return issues;
	}

	getSchemaIssues(): OneLineIssue[] {
		return [...this.schemaIssues];
	}
}

function compareRecords(a: OneLineRecord, b: OneLineRecord): number {
	const pathOrder = a.sourcePath.localeCompare(b.sourcePath);
	if (pathOrder !== 0) {
		return pathOrder;
	}
	return a.line - b.line;
}

function normalizeFolder(value: string): string {
	return value
		.trim()
		.replace(/\\/g, '/')
		.replace(/^\/+/, '')
		.replace(/\/+$/, '')
		.toLowerCase();
}

function normalizeFolders(folders: readonly string[]): string[] {
	const result: string[] = [];
	for (const folder of folders) {
		const normalized = normalizeFolder(folder);
		if (normalized.length > 0) {
			result.push(normalized);
		}
	}
	return result;
}

function isWithin(path: string, folder: string): boolean {
	return path === folder || path.startsWith(`${folder}/`);
}

export function isPathIncluded(
	path: string,
	folders: readonly string[],
	mode: ScopeMode,
): boolean {
	if (mode === 'all') {
		return true;
	}
	const normalizedPath = normalizeFolder(path);
	const normalizedFolders = normalizeFolders(folders);
	if (mode === 'include') {
		return normalizedFolders.some((folder) => isWithin(normalizedPath, folder));
	}
	return !normalizedFolders.some((folder) => isWithin(normalizedPath, folder));
}

export function schemaSignature(profiles: readonly TagProfile[]): string {
	return profiles
		.map((profile) => {
			const trigger = (profile.trigger ?? '').trim();
			const complete =
				profile.header.trim().length > 0 &&
				trigger.length > 0 &&
				triggerLength(trigger) <= MAX_TRIGGER_LENGTH &&
				(profile.snippet ?? '').trim().length > 0;
			return `${profile.tag}\u0000${profile.header}\u0000${complete ? '1' : '0'}`;
		})
		.sort()
		.join('\u0001');
}
