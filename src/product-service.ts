/**
 * Сервіс даних каталогу. Сторінки не знають, звідки беруться товари:
 * вони отримують об'єкт, що реалізує цей інтерфейс. У ЛР 13 його реалізує
 * імітація сервера (mock-service.ts), у ЛР 14 - клієнт REST API на fetch;
 * точки входу зміняться в одному рядку, де створюється сервіс.
 * Кожен метод приймає необов'язковий сигнал скасування, як і fetch.
 */
import type { Category, NewProduct, Product } from './types/product.js';
import type { CatalogQuery, Page } from './types/catalog-query.js';
import type { ProductPatch } from './types/product-patch.js';
import type { ProductReview } from './types/review.js';

export interface ProductService {
  getProducts(signal?: AbortSignal): Promise<readonly Product[]>;
  getProduct(id: string, signal?: AbortSignal): Promise<Product>;
  getProductsByCategory(category: Category, signal?: AbortSignal): Promise<readonly Product[]>;
  searchProducts(query: string, signal?: AbortSignal): Promise<readonly Product[]>;
  getReviews(productId: string, signal?: AbortSignal): Promise<readonly ProductReview[]>;
  /** Сторінка каталогу: пошук, фільтри, сортування й поділ на сторінки - на сервері (ЛР 15). */
  getPage(query: CatalogQuery, signal?: AbortSignal): Promise<Page<Product>>;
  /** Створення: id призначає сервер, повертається створений товар. */
  createProduct(item: NewProduct, signal?: AbortSignal): Promise<Product>;
  /** Часткова зміна (PATCH): лише передані поля, повертається товар після злиття. */
  updateProduct(id: string, patch: ProductPatch, signal?: AbortSignal): Promise<Product>;
  deleteProduct(id: string, signal?: AbortSignal): Promise<void>;
}
