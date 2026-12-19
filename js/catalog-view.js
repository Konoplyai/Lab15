/**
 * Відображення станів каталогу. Блоки помилки й порожнього стану є в
 * розмітці від початку й лише перемикаються атрибутом hidden.
 */
import { renderCatalog } from './catalog.js';
import { calculateStats, countByCategory } from './collection.js';
import { describeEmptyResult } from './filters.js';
import { formatFoundCount } from './format.js';
import { renderPagination } from './pagination-view.js';
import { renderStats } from './stats.js';
import { requireElement } from './dom.js';
export const LOADING_TEXT = 'Завантаження…';
export const SKELETON_COUNT = 6;
/** Скелетні картки: розміри картки, aria-hidden (про завантаження каже статус). */
function createSkeletons(template) {
    return Array.from({ length: SKELETON_COUNT }, () => {
        const fragment = document.importNode(template.content, true);
        return requireElement('.catalog__item', HTMLLIElement, fragment);
    });
}
function showEmpty(view, filter) {
    view.list.replaceChildren();
    view.emptyText.textContent = describeEmptyResult(filter);
    view.emptyBox.hidden = false;
    view.status.textContent = formatFoundCount(0);
    view.pagination.hidden = true;
    renderStats(view.statsList, calculateStats([]), countByCategory([]));
}
/**
 * Показує стан каталогу. Пошук, фільтри, сортування й поділ на сторінки
 * виконав сервер (ЛР 15): тут лише рендер отриманої сторінки, query
 * виділяє збіг у назвах. Вичерпний switch за status.
 */
export function renderCatalogState(view, state, filter, options) {
    view.errorBox.hidden = true;
    view.emptyBox.hidden = true;
    view.list.setAttribute('aria-busy', String(state.status === 'loading'));
    switch (state.status) {
        case 'loading':
            view.list.replaceChildren(...createSkeletons(view.skeletonTemplate));
            view.status.textContent = LOADING_TEXT;
            break;
        case 'success': {
            const { data, page, pages, total } = state.data;
            renderCatalog(data, view.list, view.template, view.baseHref, { favorites: options.favorites, query: filter.query });
            renderStats(view.statsList, calculateStats(data), countByCategory(data));
            view.status.textContent = pages > 1 ? `${formatFoundCount(total)}, сторінка ${page} з ${pages}` : formatFoundCount(total);
            renderPagination(view.pagination, page, pages, { ...filter, page }, view.baseHref);
            break;
        }
        case 'empty':
            showEmpty(view, filter);
            break;
        case 'error':
            view.list.replaceChildren();
            view.errorText.textContent = state.message;
            view.retryButton.hidden = !state.canRetry;
            view.errorBox.hidden = false;
            view.status.textContent = 'Каталог не завантажено';
            view.pagination.hidden = true;
            renderStats(view.statsList, calculateStats([]), countByCategory([]));
            break;
        default: {
            const unreachable = state;
            throw new Error(`Невідомий стан ${String(unreachable)}`);
        }
    }
}
//# sourceMappingURL=catalog-view.js.map