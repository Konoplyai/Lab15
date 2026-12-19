/**
 * Стан каталогу (ЛР 15): усе, що визначає видимий результат. Пошук,
 * фільтри, сортування й сторінку тепер виконує сервер одним запитом.
 */
import type { Category } from './product.js';
import type { SortKey } from './filter-state.js';

export interface CatalogQuery {
  query: string;
  category: Category | 'all';
  inStock: boolean;
  sort: SortKey;
  page: number; // від 1
}

export const DEFAULT_QUERY: Readonly<CatalogQuery> = Object.freeze({
  query: '',
  category: 'all',
  inStock: false,
  sort: 'title-asc',
  page: 1,
});

/** Карток на сторінці каталогу. */
export const PER_PAGE = 6;

/** Сторінка результату: дані й метадані з відповіді сервера. */
export interface Page<T> {
  data: readonly T[];
  page: number; // номер, який повернув сервер (може відрізнятися від запитаного)
  pages: number;
  total: number;
}
