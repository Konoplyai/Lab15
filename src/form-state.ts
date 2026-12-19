/**
 * Стан форми під час операції зміни (ЛР 15). Поки запит виконується,
 * кнопки вимкнено (друге натискання «Зберегти» не надішле дубліката),
 * форма має aria-busy="true", статус показує перебіг.
 */
import { fillForm } from './form-data.js';
import type { Product } from './types/product.js';

export function setPending(form: HTMLFormElement, status: HTMLElement, pending: boolean, text = ''): void {
  form.setAttribute('aria-busy', String(pending));
  for (const button of form.querySelectorAll('button')) {
    button.disabled = pending;
  }
  if (pending || text !== '') {
    status.textContent = text;
  }
}

/** Заповнення форми редагування даними товару, який повернув сервер. */
export function fillItemForm(form: HTMLFormElement, item: Product): void {
  fillForm(form, item);
}
