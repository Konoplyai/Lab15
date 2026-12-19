import { HttpError, NetworkError, NotFoundError, ParseError, isTimeoutError } from './errors.js';
/**
 * Повідомлення для людини. Технічний текст («Сервер відповів 503 на
 * запит /products») користувачеві нічого не скаже - він лише в консолі.
 */
export function describeError(error) {
    if (error instanceof NotFoundError) {
        return { message: 'Позицію не знайдено.', canRetry: false };
    }
    if (error instanceof NetworkError) {
        return { message: 'Немає з\'єднання із сервером. Перевірте мережу.', canRetry: true };
    }
    if (isTimeoutError(error)) {
        return { message: 'Сервер не відповідає. Спробуйте ще раз трохи пізніше.', canRetry: true };
    }
    if (error instanceof HttpError && error.status >= 500) {
        return { message: 'Сервер тимчасово недоступний.', canRetry: true };
    }
    if (error instanceof ParseError) {
        return { message: 'Сервер повернув некоректні дані.', canRetry: false };
    }
    return { message: 'Не вдалося завантажити дані.', canRetry: true };
}
/** Список від сервера - success або empty. */
export function toListState(items) {
    return items.length === 0 ? { status: 'empty' } : { status: 'success', data: items };
}
/** Сторінка від сервера: empty, якщо за умовами нічого не знайдено. */
export function toPageState(page) {
    return page.total === 0 || page.data.length === 0 ? { status: 'empty' } : { status: 'success', data: page };
}
//# sourceMappingURL=load-state.js.map