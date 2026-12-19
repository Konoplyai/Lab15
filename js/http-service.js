/**
 * Клієнт REST API (json-server), що реалізує інтерфейс ProductService.
 * Адреси будуються об'єктом URL: значення параметрів кодуються
 * автоматично, рядки адрес вручну не склеюються.
 */
import { normalize } from './collection.js';
import { HttpError, NetworkError, NotFoundError, ParseError, isAbortError } from './errors.js';
import { isProduct, isProductReview, parseList, parseOne, parsePageResponse } from './parse.js';
import { buildCatalogParams } from './catalog-query.js';
import { PER_PAGE } from './types/catalog-query.js';
/** Адреса запиту: базова адреса + шлях + параметри запиту. */
export function buildUrl(baseUrl, path, params = {}) {
    const url = new URL(path, baseUrl);
    for (const [name, value] of Object.entries(params)) {
        url.searchParams.set(name, value);
    }
    return url;
}
/**
 * Серверний пошук за тими самими полями, що й пошук у ЛР 9 (назва,
 * короткий і повний опис): умова «або» в параметрі _where. Оператор
 * contains json-server не залежить від регістру. Порожній запит -
 * без параметрів.
 */
export function buildSearchParams(query) {
    const needle = normalize(query);
    if (needle === '') {
        return {};
    }
    const where = {
        or: [
            { title: { contains: needle } },
            { summary: { contains: needle } },
            { description: { contains: needle } },
        ],
    };
    return { _where: JSON.stringify(where) };
}
/**
 * Відбір за рядковим полем. Значення зі звичайного параметра (?productId=1)
 * json-server перетворює на число й не знаходить рядок "1", тому умову
 * передаємо в _where: у JSON рядок лишається рядком.
 */
export function buildEqualsParams(field, value) {
    return { _where: JSON.stringify({ [field]: { eq: value } }) };
}
/**
 * Налаштування fetch. Тіло - рядок JSON із Content-Type: application/json;
 * без тіла (GET, DELETE) заголовка Content-Type немає.
 */
export function createRequestInit(method, body, signal) {
    const headers = { Accept: 'application/json' };
    if (body === undefined) {
        return { method, headers, signal };
    }
    headers['Content-Type'] = 'application/json';
    return { method, headers, body: JSON.stringify(body), signal };
}
/**
 * Запит і перевірка відповіді. fetch відхиляє проміс лише тоді, коли
 * відповіді немає зовсім, - це NetworkError (вихідна помилка в cause).
 * Відповідь 404 чи 500 - успішно отримана відповідь, код перевіряємо
 * самі. Скасування не загортаємо: сторінки розпізнають його isAbortError.
 */
export async function requestText(fetchFn, url, init) {
    let response;
    try {
        response = await fetchFn(url, init);
    }
    catch (error) {
        if (isAbortError(error)) {
            throw error;
        }
        throw new NetworkError({ cause: error });
    }
    if (!response.ok) {
        throw new HttpError(response.status, url.pathname);
    }
    return response.text();
}
/** Розбір тексту: SyntaxError з JSON.parse стає ParseError. */
function parseOrThrow(parse) {
    try {
        return parse();
    }
    catch (error) {
        throw new ParseError({ cause: error });
    }
}
/**
 * Клієнт API. Тіло читається text(), а не json(): у TypeScript json()
 * повертає any і пропускає будь-які дані без перевірки. fetch передається
 * параметром - у перевірках його підміняють.
 */
export function createHttpService(baseUrl, fetchFn = fetch) {
    async function getList(path, params, isItem, signal) {
        const text = await requestText(fetchFn, buildUrl(baseUrl, path, params), createRequestInit('GET', undefined, signal));
        return parseOrThrow(() => parseList(text, isItem));
    }
    /**
     * Запит до одного товару: 404 для GET, PATCH чи DELETE означає «товару
     * не існує» (можливо, його вже видалив інший адміністратор).
     */
    async function requestOne(id, init) {
        try {
            return await requestText(fetchFn, buildUrl(baseUrl, `products/${encodeURIComponent(id)}`), init);
        }
        catch (error) {
            if (error instanceof HttpError && error.status === 404) {
                throw new NotFoundError(id);
            }
            throw error;
        }
    }
    /** Відповідь з одним товаром; сторінки працюють з об'єктом, який повернув сервер. */
    function parseProduct(text) {
        const product = parseOrThrow(() => parseOne(text, isProduct));
        if (product === null) {
            throw new ParseError();
        }
        return product;
    }
    return {
        getProducts(signal) {
            return getList('products', {}, isProduct, signal);
        },
        async getProduct(id, signal) {
            return parseProduct(await requestOne(id, createRequestInit('GET', undefined, signal)));
        },
        getProductsByCategory(category, signal) {
            return getList('products', { category }, isProduct, signal);
        },
        searchProducts(query, signal) {
            return getList('products', buildSearchParams(query), isProduct, signal);
        },
        getReviews(productId, signal) {
            return getList('reviews', buildEqualsParams('productId', productId), isProductReview, signal);
        },
        async getPage(query, signal) {
            const url = buildUrl(baseUrl, 'products', buildCatalogParams(query, PER_PAGE));
            const text = await requestText(fetchFn, url, createRequestInit('GET', undefined, signal));
            const page = parseOrThrow(() => parsePageResponse(text, isProduct));
            if (page === null) {
                throw new ParseError();
            }
            return page;
        },
        async createProduct(item, signal) {
            // Тіло без id: ідентифікатор генерує сервер і повертає у відповіді 201
            const text = await requestText(fetchFn, buildUrl(baseUrl, 'products'), createRequestInit('POST', item, signal));
            return parseProduct(text);
        },
        async updateProduct(id, patch, signal) {
            return parseProduct(await requestOne(id, createRequestInit('PATCH', patch, signal)));
        },
        async deleteProduct(id, signal) {
            await requestOne(id, createRequestInit('DELETE', undefined, signal));
        },
    };
}
//# sourceMappingURL=http-service.js.map