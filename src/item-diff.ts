/**
 * Різниця між вихідним товаром і даними форми редагування (ЛР 15).
 * PATCH надсилає лише змінені поля: менше даних і менший ризик
 * перезаписати поле, яке тим часом змінив інший адміністратор.
 */
import type { NewProduct, Product } from './types/product.js';
import type { ProductPatch } from './types/product-patch.js';

/** Поля, які змінює форма редагування. */
export const EDITABLE_FIELDS: readonly (keyof NewProduct)[] = [
  'title', 'sku', 'category', 'price', 'oldPrice', 'priceUnit', 'stock', 'addedAt',
  'image', 'imageAlt', 'summary', 'description', 'inStock', 'seasons',
];

/** Поля, яких у формі немає (як кліматична таблиця у варіанті 6): беруться з вихідного товару. */
export const READONLY_FIELDS: readonly (keyof NewProduct)[] = ['specs', 'packages'];

/**
 * Узагальнена функція копіювання поля. Запис patch[key] = source[key] зі
 * змінною key типу keyof NewProduct компілятор не приймає: праворуч -
 * об'єднання типів усіх полів. Параметр K зв'язує ключ і значення:
 * для конкретного K обидві частини мають тип NewProduct[K].
 */
function copyField<K extends keyof NewProduct>(patch: ProductPatch, source: NewProduct, key: K): void {
  patch[key] = source[key];
}

/** Порівняння за вмістом: масиви (сезони) - не за посиланням. */
function isSameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function diffItem(original: Product, edited: NewProduct): ProductPatch {
  const patch: ProductPatch = {};
  for (const key of EDITABLE_FIELDS) {
    if (!isSameValue(original[key], edited[key])) {
      copyField(patch, edited, key);
    }
  }
  return patch;
}

export function isEmptyPatch(patch: ProductPatch): boolean {
  return Object.keys(patch).length === 0;
}
