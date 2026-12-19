/** Поля, які змінює форма редагування. */
export const EDITABLE_FIELDS = [
    'title', 'sku', 'category', 'price', 'oldPrice', 'priceUnit', 'stock', 'addedAt',
    'image', 'imageAlt', 'summary', 'description', 'inStock', 'seasons',
];
/** Поля, яких у формі немає (як кліматична таблиця у варіанті 6): беруться з вихідного товару. */
export const READONLY_FIELDS = ['specs', 'packages'];
/**
 * Узагальнена функція копіювання поля. Запис patch[key] = source[key] зі
 * змінною key типу keyof NewProduct компілятор не приймає: праворуч -
 * об'єднання типів усіх полів. Параметр K зв'язує ключ і значення:
 * для конкретного K обидві частини мають тип NewProduct[K].
 */
function copyField(patch, source, key) {
    patch[key] = source[key];
}
/** Порівняння за вмістом: масиви (сезони) - не за посиланням. */
function isSameValue(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}
export function diffItem(original, edited) {
    const patch = {};
    for (const key of EDITABLE_FIELDS) {
        if (!isSameValue(original[key], edited[key])) {
            copyField(patch, edited, key);
        }
    }
    return patch;
}
export function isEmptyPatch(patch) {
    return Object.keys(patch).length === 0;
}
//# sourceMappingURL=item-diff.js.map