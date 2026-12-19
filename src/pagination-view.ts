/**
 * Перемикач сторінок каталогу: <nav aria-label> з посиланнями на реальні
 * адреси (їх можна відкрити в новій вкладці), поточна сторінка - span з
 * aria-current="page". Якщо сторінка одна - перемикач прихований.
 */
import { buildCatalogUrl } from './catalog-query.js';
import type { CatalogQuery } from './types/catalog-query.js';

function createLink(text: string, page: number, query: CatalogQuery, href: string, label?: string): HTMLLIElement {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'pagination__link';
  link.href = buildCatalogUrl({ ...query, page }, href);
  link.dataset.page = String(page);
  link.textContent = text;
  if (label !== undefined) {
    link.setAttribute('aria-label', label);
  }
  item.append(link);
  return item;
}

export function renderPagination(nav: HTMLElement, current: number, pages: number, query: CatalogQuery, href: string): void {
  const list = nav.querySelector('ul');
  if (list === null) {
    return;
  }
  nav.hidden = pages <= 1;
  const items: HTMLLIElement[] = [];
  if (current > 1) {
    items.push(createLink('Попередня', current - 1, query, href));
  }
  for (let page = 1; page <= pages; page += 1) {
    if (page === current) {
      const item = document.createElement('li');
      const span = document.createElement('span');
      span.className = 'pagination__current';
      span.setAttribute('aria-current', 'page');
      span.textContent = String(page);
      item.append(span);
      items.push(item);
    } else {
      items.push(createLink(String(page), page, query, href, `Сторінка ${page}`));
    }
  }
  if (current < pages) {
    items.push(createLink('Наступна', current + 1, query, href));
  }
  list.replaceChildren(...items);
}

/**
 * Номер сторінки для звичайного клацання по посиланню перемикача або null.
 * Клацання з Ctrl, Shift, Alt, Meta чи не лівою кнопкою не перехоплюємо:
 * браузер відкриє посилання в новій вкладці чи вікні.
 */
export function readLinkTarget(event: MouseEvent): number | null {
  if (event.button !== 0 || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) {
    return null;
  }
  if (!(event.target instanceof Element)) {
    return null;
  }
  const link = event.target.closest('a[data-page]');
  if (!(link instanceof HTMLAnchorElement)) {
    return null;
  }
  const page = Number(link.dataset.page);
  return Number.isInteger(page) && page > 0 ? page : null;
}
