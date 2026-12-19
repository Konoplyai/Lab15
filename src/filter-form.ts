/**
 * Форма фільтрів і стан каталогу (ЛР 15). Пошук, категорія, наявність і
 * сортування - з форми; сторінка при зміні фільтрів завжди перша.
 */
import { readFilterState, writeFilterState } from './filters.js';
import type { FilterControls } from './filters.js';
import type { CatalogQuery } from './types/catalog-query.js';

export function readQueryFromForm(form: HTMLFormElement): CatalogQuery {
  return { ...readFilterState(new FormData(form)), page: 1 };
}

/** Відновлює поля форми за станом (адреса, кнопки «Назад» і «Вперед»). */
export function fillFilterForm(controls: FilterControls, query: CatalogQuery): void {
  writeFilterState(controls, query);
}
