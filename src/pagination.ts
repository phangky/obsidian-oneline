export interface PageSlice<T> {
	items: T[];
	page: number;
	pageCount: number;
	total: number;
	perPage: number;
}

const DEFAULT_PER_PAGE = 20;
const MIN_PER_PAGE = 1;
const MAX_PER_PAGE = 200;

export function paginate<T>(
	items: readonly T[],
	perPage: number,
	page: number,
): PageSlice<T> {
	const safePerPage = clampPerPage(perPage);
	const total = items.length;
	const pageCount = Math.max(1, Math.ceil(total / safePerPage));
	const requestedPage = Number.isFinite(page) ? Math.trunc(page) : 0;
	const safePage = Math.min(Math.max(0, requestedPage), pageCount - 1);
	const start = safePage * safePerPage;
	return {
		items: items.slice(start, start + safePerPage),
		page: safePage,
		pageCount,
		total,
		perPage: safePerPage,
	};
}

function clampPerPage(value: number): number {
	if (!Number.isFinite(value)) {
		return DEFAULT_PER_PAGE;
	}
	return Math.min(MAX_PER_PAGE, Math.max(MIN_PER_PAGE, Math.trunc(value)));
}
