/**
 * Повідомлення після переходу на іншу сторінку (ЛР 15): «Позицію додано»
 * після створення, «Позицію видалено» після видалення. В адресі передається
 * лише ключ з відомого набору, а текст береться звідси: довільний текст з
 * адреси на сторінці не показується ніколи.
 */
export const NOTICES = {
  created: 'Позицію додано.',
  deleted: 'Позицію видалено.',
} as const;

export type Notice = keyof typeof NOTICES;

function isNotice(value: string): value is Notice {
  return Object.hasOwn(NOTICES, value);
}

/** Текст повідомлення за параметром notice або null для відсутнього чи стороннього значення. */
export function readNotice(params: URLSearchParams): string | null {
  const value = params.get('notice');
  return value !== null && isNotice(value) ? NOTICES[value] : null;
}

/**
 * Показує повідомлення в області role="status" і прибирає notice з
 * адреси, щоб оновлення сторінки не показало його вдруге.
 */
export function showNotice(element: HTMLElement): void {
  const url = new URL(window.location.href);
  const text = readNotice(url.searchParams);
  if (url.searchParams.has('notice')) {
    url.searchParams.delete('notice');
    window.history.replaceState(null, '', url);
  }
  if (text !== null) {
    element.textContent = text;
    element.hidden = false;
  }
}
