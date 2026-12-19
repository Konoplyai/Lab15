/**
 * Завантаження каталогу з сервісу: стан loading, автоматичний повтор
 * тимчасових збоїв, потім success, empty або error. Модуль не знає,
 * звідки сервіс бере дані: REST API чи імітація.
 */
import { isAbortError } from './errors.js';
import { withTimeout } from './latest-request.js';
import { DEFAULT_RETRY, retry } from './retry.js';
import { REQUEST_TIMEOUT_MS } from './config.js';
import { describeError, toPageState } from './load-state.js';
import { renderCatalogState } from './catalog-view.js';
/**
 * Повертає отриману сторінку (точка входу виправляє номер сторінки в
 * адресі, якщо сервер його нормалізував) або null. Усі помилки обробляються тут.
 * signal - сигнал точки входу: новий запит скасовує попередній, і тоді
 * нічого не показуємо; тайм-аут спроби при нескасованому signal - збій.
 */
export async function loadCatalog(service, view, filter, options, signal) {
    renderCatalogState(view, { status: 'loading' }, filter, options);
    try {
        // Тимчасові збої повторюються автоматично; кожна спроба - з власним тайм-аутом
        // Одна сторінка вже відібраних і впорядкованих даних; повтор - лише для читання
        const page = await retry(() => service.getPage(filter, withTimeout(signal, REQUEST_TIMEOUT_MS)), { ...DEFAULT_RETRY, signal });
        renderCatalogState(view, toPageState(page), filter, options);
        return page;
    }
    catch (error) {
        if (isAbortError(error) && signal.aborted) {
            return null; // скасовано новим запитом
        }
        console.error(error);
        renderCatalogState(view, { status: 'error', ...describeError(error) }, filter, options);
        return null;
    }
}
//# sourceMappingURL=catalog-loader.js.map