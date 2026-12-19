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
import type { CatalogQuery, Page } from './types/catalog-query.js';
import type { ProductPatch } from './types/product-patch.js';
import type { ProductService } from './product-service.js';
import type { Category, NewProduct, Product } from './types/product.js';
import type { ProductReview } from './types/review.js';

/** Тип функції fetch: у перевірках її підміняють функцією з готовими відповідями. */
export type FetchFn = typeof fetch;

/** Адреса запиту: базова адреса + шлях + параметри запиту. */
export function buildUrl(baseUrl: string, path: string, params: Readonly<Record<string, string>> = {}): URL {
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
export function buildSearchParams(query: string): Record<string, string> {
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
export function buildEqualsParams(field: string, value: string): Record<string, string> {
  return { _where: JSON.stringify({ [field]: { eq: value } }) };
}

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/**
 * Налаштування fetch. Тіло - рядок JSON із Content-Type: application/json;
 * без тіла (GET, DELETE) заголовка Content-Type немає.
 */
export function createRequestInit(method: HttpMethod, body: unknown, signal?: AbortSignal): RequestInit {
  const headers: Record<string, string> = { Accept: 'application/json' };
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
export async function requestText(fetchFn: FetchFn, url: URL, init: RequestInit): Promise<string> {
  let response: Response;
  try {
    response = await fetchFn(url, init);
  } catch (error) {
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
function parseOrThrow<T>(parse: () => T): T {
  try {
    return parse();
  } catch (error) {
    throw new ParseError({ cause: error });
  }
}

/**
 * Клієнт API. Тіло читається text(), а не json(): у TypeScript json()
 * повертає any і пропускає будь-які дані без перевірки. fetch передається
 * параметром - у перевірках його підміняють.
 */
export function createHttpService(baseUrl: string, fetchFn: FetchFn = fetch): ProductService {
  async function getList<T>(
    path: string,
    params: Readonly<Record<string, string>>,
    isItem: (value: unknown) => value is T,
    signal?: AbortSignal,
  ): Promise<T[]> {
    const text = await requestText(fetchFn, buildUrl(baseUrl, path, params), createRequestInit('GET', undefined, signal));
    return parseOrThrow(() => parseList(text, isItem));
  }

  /**
   * Запит до одного товару: 404 для GET, PATCH чи DELETE означає «товару
   * не існує» (можливо, його вже видалив інший адміністратор).
   */
  async function requestOne(id: string, init: RequestInit): Promise<string> {
    try {
      return await requestText(fetchFn, buildUrl(baseUrl, `products/${encodeURIComponent(id)}`), init);
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) {
        throw new NotFoundError(id);
      }
      throw error;
    }
  }

  /** Відповідь з одним товаром; сторінки працюють з об'єктом, який повернув сервер. */
  function parseProduct(text: string): Product {
    const product = parseOrThrow(() => parseOne(text, isProduct));
    if (product === null) {
      throw new ParseError();
    }
    return product;
  }

  return {
    getProducts(signal?: AbortSignal): Promise<readonly Product[]> {
      return getList('products', {}, isProduct, signal);
    },

    async getProduct(id: string, signal?: AbortSignal): Promise<Product> {
      return parseProduct(await requestOne(id, createRequestInit('GET', undefined, signal)));
    },

    getProductsByCategory(category: Category, signal?: AbortSignal): Promise<readonly Product[]> {
      return getList('products', { category }, isProduct, signal);
    },

    searchProducts(query: string, signal?: AbortSignal): Promise<readonly Product[]> {
      return getList('products', buildSearchParams(query), isProduct, signal);
    },

    getReviews(productId: string, signal?: AbortSignal): Promise<readonly ProductReview[]> {
      return getList('reviews', buildEqualsParams('productId', productId), isProductReview, signal);
    },

    async getPage(query: CatalogQuery, signal?: AbortSignal): Promise<Page<Product>> {
      const url = buildUrl(baseUrl, 'products', buildCatalogParams(query, PER_PAGE));
      const text = await requestText(fetchFn, url, createRequestInit('GET', undefined, signal));
      const page = parseOrThrow(() => parsePageResponse(text, isProduct));
      if (page === null) {
        throw new ParseError();
      }
      return page;
    },

    async createProduct(item: NewProduct, signal?: AbortSignal): Promise<Product> {
      // Тіло без id: ідентифікатор генерує сервер і повертає у відповіді 201
      const text = await requestText(fetchFn, buildUrl(baseUrl, 'products'), createRequestInit('POST', item, signal));
      return parseProduct(text);
    },

    async updateProduct(id: string, patch: ProductPatch, signal?: AbortSignal): Promise<Product> {
      return parseProduct(await requestOne(id, createRequestInit('PATCH', patch, signal)));
    },

    async deleteProduct(id: string, signal?: AbortSignal): Promise<void> {
      await requestOne(id, createRequestInit('DELETE', undefined, signal));
    },
  };
}
