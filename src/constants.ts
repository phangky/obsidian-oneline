export const MAX_TRIGGER_LENGTH = 20;

export function triggerLength(value: string): number {
	return Array.from(value).length;
}
