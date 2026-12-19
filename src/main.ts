/**
 * Точка входу сторінки каталогу: створює сервіс, знаходить елементи,
 * зберігає стан, реєструє обробники й викликає функції інших модулів.
 * Стан каталогу (пошук, категорія, наявність, сортування, сторінка) живе
 * в адресному рядку; пошук, фільтри й поділ на сторінки виконує сервер.
 */
import { readMockOptions } from './mock-service.js';
import { createService } from './create-service.js';
import { readDataSource } from './config.js';
import { loadCatalog } from './catalog-loader.js';
import { createLatestRequest } from './latest-request.js';
import type { CatalogRenderOptions, CatalogView } from './catalog-view.js';
import { requireElement } from './dom.js';
import { handleCatalogClick } from './actions.js';
import { formatFavoritesCount } from './format.js';
import { debounce } from './debounce.js';
import { getFilterControls } from './filters.js';
import { buildCatalogUrl, readCatalogQuery } from './catalog-query.js';
import { fillFilterForm, readQueryFromForm } from './filter-form.js';
import { readLinkTarget } from './pagination-view.js';
import { DEFAULT_QUERY } from './types/catalog-query.js';
import type { CatalogQuery } from './types/catalog-query.js';
import { showNotice } from './notice.js';

const SEARCH_DELAY_MS = 250;

// Джерело даних: API на localhost, імітація на GitHub Pages; ?source= має пріоритет.
// Для імітації діє режим налагодження ?delay=мс і ?failureRate=0..1.
const service = createService(readDataSource(new URL(window.location.href)), readMockOptions(window.location.search));
// Кожна зміна стану скасовує попередній запит
const nextSignal = createLatestRequest();

const form = requireElement('#filters-form', HTMLFormElement);
const favoritesCounter = requireElement('#favorites-counter', HTMLParagraphElement);
const catalogTitle = requireElement('#catalog-title', HTMLHeadingElement);
const controls = getFilterControls(form);
const view: CatalogView = {
  list: requireElement('#catalog-list', HTMLUListElement),
  template: requireElement('#product-card-template', HTMLTemplateElement),
  skeletonTemplate: requireElement('#skeleton-card-template', HTMLTemplateElement),
  status: requireElement('#catalog-count', HTMLParagraphElement),
  statsList: requireElement('#stats-list', HTMLDListElement),
  errorBox: requireElement('#catalog-error', HTMLDivElement),
  errorText: requireElement('#catalog-error-text', HTMLParagraphElement),
  retryButton: requireElement('#catalog-retry', HTMLButtonElement),
  emptyBox: requireElement('#catalog-empty', HTMLDivElement),
  emptyText: requireElement('#catalog-empty-text', HTMLParagraphElement),
  pagination: requireElement('#pagination', HTMLElement),
  baseHref: window.location.href,
};

// Повідомлення після видалення (?notice=deleted) - до того, як адресу буде переписано
showNotice(requireElement('#notice', HTMLParagraphElement));

// Стан каталогу - з адреси; некоректні параметри вже замінено значеннями за замовчуванням
let query: CatalogQuery = readCatalogQuery(new URLSearchParams(window.location.search));
const favorites = new Set<string>();
const renderOptions: CatalogRenderOptions = { favorites };
fillFilterForm(controls, query);
window.history.replaceState(null, '', buildCatalogUrl(query, window.location.href));

/** Завантажує сторінку каталогу для поточного стану. */
async function load(focusTitle = false): Promise<void> {
  const page = await loadCatalog(service, view, query, renderOptions, nextSignal());
  if (page === null) {
    return;
  }
  // Сервер нормалізує номер за межами (page=99 - остання сторінка): виправляємо адресу
  if (page.page !== query.page) {
    query = { ...query, page: page.page };
    window.history.replaceState(null, '', buildCatalogUrl(query, window.location.href));
  }
  if (focusTitle) {
    catalogTitle.focus();
  }
}

/**
 * Новий стан: replace - під час набору пошуку (кожна літера не стає
 * кроком історії), push - перехід сторінкою, зміна фільтрів, скидання.
 */
function setQuery(next: CatalogQuery, mode: 'push' | 'replace', focusTitle = false): void {
  query = next;
  const url = buildCatalogUrl(query, window.location.href);
  if (mode === 'push') {
    window.history.pushState(null, '', url);
  } else {
    window.history.replaceState(null, '', url);
  }
  void load(focusTitle);
}

function handleFavoriteToggle(id: string, pressed: boolean): void {
  if (pressed) {
    favorites.add(id);
  } else {
    favorites.delete(id);
  }
  favoritesCounter.textContent = formatFavoritesCount(favorites.size);
}

// Пошук - з відкладенням; новий запит повертає на першу сторінку
const applySearchLater = debounce(() => setQuery(readQueryFromForm(form), 'replace'), SEARCH_DELAY_MS);

form.addEventListener('input', (event) => {
  if (event.target === controls.query) {
    applySearchLater();
  }
});

// Категорія, «Лише в наявності» й сортування - новий запис в історії
form.addEventListener('change', (event) => {
  if (event.target !== controls.query) {
    setQuery(readQueryFromForm(form), 'push');
  }
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  setQuery(readQueryFromForm(form), 'replace');
});

// Під час події reset поля ще мають старі значення, тому стан - з константи
form.addEventListener('reset', () => {
  const resetFromEmptyState = view.emptyBox.contains(document.activeElement);
  setQuery({ ...DEFAULT_QUERY }, 'push');
  if (resetFromEmptyState) {
    controls.query.focus();
  }
});

// Перемикач сторінок: звичайне клацання - без перезавантаження, з записом в історії
view.pagination.addEventListener('click', (event) => {
  const page = readLinkTarget(event);
  if (page === null) {
    return;
  }
  event.preventDefault();
  setQuery({ ...query, page }, 'push', true);
});

// «Назад» і «Вперед»: стан з адреси, форма й каталог - без зміни історії
window.addEventListener('popstate', () => {
  query = readCatalogQuery(new URLSearchParams(window.location.search));
  fillFilterForm(controls, query);
  void load();
});

view.list.addEventListener('click', (event) => handleCatalogClick(event, view.list, handleFavoriteToggle));

// Ручний повтор - з поточним станом
view.retryButton.addEventListener('click', () => {
  void load();
});

void load();
