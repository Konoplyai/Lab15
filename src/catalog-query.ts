/**
 * Стан каталогу в адресі й у запиті до json-server (ЛР 15).
 * Адреса - межа програми: параметри будь-хто може змінити вручну, тож
 * кожен перевіряється, а некоректний замінюється значенням за замовчуванням.
 */
import { normalize } from './collection.js';
import { isCategoryFilter, isSortKey } from './guards.js';
import { DEFAULT_QUERY } from './types/catalog-query.js';
import type { CatalogQuery } from './types/catalog-query.js';
import type { SortKey } from './types/filter-state.js';

const MAX_QUERY_LENGTH = 100;
const MAX_PAGE = 10_000;

/** Ключ сортування - параметр _sort json-server (мінус - за спаданням). */
const SORT_PARAMS = {
  'title-asc': 'title',
  'price-asc': 'price',
  'price-desc': '-price',
  'date-desc': '-addedAt',
} satisfies Record<SortKey, string>;

/** Номер сторінки: ціле від 1; усе інше - 1. */
function parsePage(raw: string | null): number {
  if (raw === null || !/^[1-9][0-9]{0,4}$/.test(raw)) {
    return DEFAULT_QUERY.page;
  }
  return Math.min(Number(raw), MAX_PAGE);
}

/** Стан каталогу з параметрів адреси q, category, inStock, sort, page. */
export function readCatalogQuery(params: URLSearchParams): CatalogQuery {
  const category = params.get('category') ?? '';
  const sort = params.get('sort') ?? '';
  return {
    query: (params.get('q') ?? DEFAULT_QUERY.query).slice(0, MAX_QUERY_LENGTH),
    category: isCategoryFilter(category) ? category : DEFAULT_QUERY.category,
    inStock: params.get('inStock') === 'true',
    sort: isSortKey(sort) ? sort : DEFAULT_QUERY.sort,
    page: parsePage(params.get('page')),
  };
}

/** Рядок запиту без значень за замовчуванням ('' для стану за замовчуванням). */
export function writeCatalogQuery(query: CatalogQuery): string {
  const params = new URLSearchParams();
  if (query.query.trim() !== '') {
    params.set('q', query.query.trim());
  }
  if (query.category !== DEFAULT_QUERY.category) {
    params.set('category', query.category);
  }
  if (query.inStock) {
    params.set('inStock', 'true');
  }
  if (query.sort !== DEFAULT_QUERY.sort) {
    params.set('sort', query.sort);
  }
  if (query.page !== DEFAULT_QUERY.page) {
    params.set('page', String(query.page));
  }
  return params.toString();
}

/**
 * Умова відбору для _where. _where перекриває звичайні параметри відбору,
 * тому категорія, наявність і пошук «або» - в одному об'єкті (умови
 * верхнього рівня поєднуються через «і»). null - без умов.
 */
export function buildWhere(query: CatalogQuery): Record<string, unknown> | null {
  const where: Record<string, unknown> = {};
  if (query.category !== 'all') {
    where.category = { eq: query.category };
  }
  if (query.inStock) {
    where.inStock = { eq: true };
  }
  const needle = normalize(query.query);
  if (needle !== '') {
    where.or = [
      { title: { contains: needle } },
      { summary: { contains: needle } },
      { description: { contains: needle } },
    ];
  }
  return Object.keys(where).length === 0 ? null : where;
}

/** Параметри запиту сторінки каталогу: сортування, сторінка, умова. */
export function buildCatalogParams(query: CatalogQuery, perPage: number): Record<string, string> {
  const params: Record<string, string> = {
    _sort: SORT_PARAMS[query.sort],
    _page: String(query.page),
    _per_page: String(perPage),
  };
  const where = buildWhere(query);
  if (where !== null) {
    params._where = JSON.stringify(where);
  }
  return params;
}

/** Параметри режиму налагодження й вибору джерела - не частина стану каталогу, але зберігаються. */
const KEEP_PARAMS = ['delay', 'failureRate', 'source'] as const;

/** Повна адреса сторінки каталогу для стану query (для history і посилань). */
export function buildCatalogUrl(query: CatalogQuery, href: string): string {
  const url = new URL(href);
  const params = new URLSearchParams(writeCatalogQuery(query));
  for (const name of KEEP_PARAMS) {
    const value = url.searchParams.get(name);
    if (value !== null) {
      params.set(name, value);
    }
  }
  url.search = params.toString();
  url.hash = '';
  return url.href;
}
