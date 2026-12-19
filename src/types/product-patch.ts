/**
 * Часткові зміни товару для PATCH: лише змінені поля. Partial робить
 * кожне поле NewProduct необов'язковим, id змінювати не можна взагалі.
 */
import type { NewProduct } from './product.js';

export type ProductPatch = Partial<NewProduct>;
