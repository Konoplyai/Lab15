/**
 * Тимчасовий модуль перевірок ЛР 15. Підмінена функція fetch записує
 * кожен запит (метод, адресу, Content-Type, тіло) - перевіряється не
 * лише результат, а й сам запит. Запуск: npm run checks.
 */
import { createHttpService } from './http-service.js';
import type { FetchFn } from './http-service.js';
import { NotFoundError } from './errors.js';
import { buildCatalogParams, readCatalogQuery, writeCatalogQuery } from './catalog-query.js';
import { paginate } from './paginate.js';
import { isProduct, parsePageResponse } from './parse.js';
import { EDITABLE_FIELDS, READONLY_FIELDS, diffItem, isEmptyPatch } from './item-diff.js';
import { createMockService, DEFAULT_MOCK_OPTIONS } from './mock-service.js';
import { readNotice } from './notice.js';
import { DEFAULT_QUERY } from './types/catalog-query.js';
import type { NewProduct, Product } from './types/product.js';
import { products } from './data.js';
import { reviews } from './reviews-data.js';

const BASE = 'http://localhost:3000/';
let passed = 0;

function check(condition: boolean, name: string): void {
  console.assert(condition, name);
  if (condition) {
    passed += 1;
  }
}

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

interface Call {
  method: string;
  url: string;
  body: string | null;
  contentType: string | null;
}

/** fetch, що записує запити й повертає одну підготовлену відповідь. */
function recordingFetch(body: unknown, status = 200): { fetchFn: FetchFn; calls: Call[] } {
  const calls: Call[] = [];
  const fetchFn: FetchFn = async (input, init) => {
    const headers = new Headers(init?.headers);
    calls.push({
      method: init?.method ?? 'GET',
      url: String(input),
      body: typeof init?.body === 'string' ? init.body : null,
      contentType: headers.get('Content-Type'),
    });
    return new Response(JSON.stringify(body), { status });
  };
  return { fetchFn, calls };
}

function requireFirst(): Product {
  const item = products[0];
  if (item === undefined) {
    throw new Error('Немає даних');
  }
  return item;
}
const first: Product = requireFirst();
const { id: _unusedId, ...newItem } = first;
const NEW_ITEM: NewProduct = newItem;

async function checkClient(): Promise<void> {
  const created = recordingFetch({ ...NEW_ITEM, id: 'srv1' }, 201);
  const product = await createHttpService(BASE, created.fetchFn).createProduct(NEW_ITEM);
  const sent = created.calls[0];
  check(sent?.method === 'POST' && sent.contentType === 'application/json' && sent.body !== null && !sent.body.includes('"id"') && product.id === 'srv1',
    'createItem: POST, JSON без id, id з відповіді');

  const patched = recordingFetch({ ...first, price: 99 });
  await createHttpService(BASE, patched.fetchFn).updateProduct('1', { price: 99 });
  check(patched.calls[0]?.method === 'PATCH' && patched.calls[0].body === '{"price":99}', 'updateItem: PATCH лише зі зміненим полем');

  const removed = recordingFetch(first);
  await createHttpService(BASE, removed.fetchFn).deleteProduct('1');
  check(removed.calls[0]?.method === 'DELETE' && removed.calls[0].body === null && removed.calls[0].contentType === null, 'deleteItem: DELETE без тіла');

  const missing = await captureError(createHttpService(BASE, recordingFetch({}, 404).fetchFn).updateProduct('x9', { price: 1 }));
  check(missing instanceof NotFoundError && missing.id === 'x9', 'updateItem для 404 - NotFoundError');
}

async function checkQuery(): Promise<void> {
  const wrong = readCatalogQuery(new URLSearchParams('category=juice&sort=random&page=-3'));
  check(wrong.category === 'all' && wrong.sort === 'title-asc' && wrong.page === 1, 'readCatalogQuery: некоректні значення - за замовчуванням');
  check(readCatalogQuery(new URLSearchParams('page=abc')).page === 1, 'readCatalogQuery: нечислова сторінка - 1');
  check(writeCatalogQuery(DEFAULT_QUERY) === '', 'writeCatalogQuery: стан за замовчуванням - порожній рядок');

  const withSearch = buildCatalogParams({ ...DEFAULT_QUERY, category: 'seeds', query: ' Томат ' }, 6);
  check(withSearch._where === '{"category":{"eq":"seeds"},"or":[{"title":{"contains":"томат"}},{"summary":{"contains":"томат"}},{"description":{"contains":"томат"}}]}',
    'buildCatalogParams: категорія з пошуком в одному _where');
  const plain = buildCatalogParams(DEFAULT_QUERY, 6);
  check(plain._where === undefined && plain._sort === 'title' && plain._page === '1' && plain._per_page === '6', 'buildCatalogParams: без умов');

  check(paginate([1, 2, 3, 4, 5, 6, 7], 99, 6).page === 2, 'paginate: сторінка за межами - остання');
  const empty = paginate([], 1, 6);
  check(empty.page === 1 && empty.pages === 1 && empty.data.length === 0, 'paginate: порожній масив');

  const page = parsePageResponse(JSON.stringify({ first: 1, prev: 2, next: null, last: 3, pages: 3, items: 14, data: [first, { id: 1 }] }), isProduct);
  check(page !== null && page.page === 3 && page.data.length === 1 && page.total === 14, 'parsePageResponse: номер сторінки prev + 1, некоректні елементи відкинуто');
  check(parsePageResponse('[]', isProduct) === null, 'parsePageResponse: масив замість сторінки - null');
  await Promise.resolve();
}

async function checkDiff(): Promise<void> {
  check(isEmptyPatch(diffItem(first, NEW_ITEM)), 'diffItem: без змін - порожній');
  const patch = diffItem(first, { ...NEW_ITEM, price: 40, seasons: [...first.seasons] });
  check(JSON.stringify(patch) === '{"price":40}', 'diffItem: змінилося одне поле');
  const allKeys = Object.keys(NEW_ITEM).toSorted();
  const covered = [...EDITABLE_FIELDS, ...READONLY_FIELDS].map(String).toSorted();
  check(JSON.stringify(allKeys) === JSON.stringify(covered), 'EDITABLE_FIELDS + READONLY_FIELDS покривають усі поля моделі');
  await Promise.resolve();
}

async function checkMock(): Promise<void> {
  const mock = createMockService(products, reviews, { ...DEFAULT_MOCK_OPTIONS, minDelayMs: 1, maxDelayMs: 1, createId: () => 'mock-1' });
  const created: Product = await mock.createProduct({ ...NEW_ITEM, title: 'Нова позиція' });
  check(created.id === 'mock-1' && (await mock.getProduct('mock-1')).title === 'Нова позиція', 'імітація: створення з передбачуваним id');
  const updated = await mock.updateProduct('mock-1', { price: 77 });
  check(updated.price === 77 && updated.title === 'Нова позиція', 'імітація: часткова зміна');
  await mock.deleteProduct('mock-1');
  check(await captureError(mock.getProduct('mock-1')) instanceof NotFoundError, 'імітація: видалення');
  check((await mock.getPage({ ...DEFAULT_QUERY, page: 3 })).data.length === 2, 'імітація: третя сторінка з 14 товарів - 2 картки');
}

async function checkNotice(): Promise<void> {
  check(readNotice(new URLSearchParams('notice=created')) === 'Позицію додано.', 'readNotice: відоме значення');
  check(readNotice(new URLSearchParams('notice=%3Cscript%3E')) === null && readNotice(new URLSearchParams('notice=toString')) === null, 'readNotice: стороннє значення - null');
  await Promise.resolve();
}

await checkClient();
await checkQuery();
await checkDiff();
await checkMock();
await checkNotice();
console.log(`Перевірок пройдено: ${passed}`);
