/**
 * Форма фільтрів і стан каталогу (ЛР 15). Пошук, категорія, наявність і
 * сортування - з форми; сторінка при зміні фільтрів завжди перша.
 */
import { readFilterState, writeFilterState } from './filters.js';
export function readQueryFromForm(form) {
    return { ...readFilterState(new FormData(form)), page: 1 };
}
/** Відновлює поля форми за станом (адреса, кнопки «Назад» і «Вперед»). */
export function fillFilterForm(controls, query) {
    writeFilterState(controls, query);
}
//# sourceMappingURL=filter-form.js.map