/**
 * Розбір JSON-відповідей сервісу на межі програми. Результат JSON.parse
 * має тип unknown і проходить функції-перевірки типу: у програму
 * потрапляють лише значення правильної форми. У ЛР 13 текст JSON створює
 * імітація сервера, у ЛР 14 він надходитиме з мережі - функції розбору
 * залишаться тими самими.
 */
import { isCategory, isRating, isSeason } from './guards.js';
export function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
/** Масив, усі елементи якого проходять перевірку isItem. */
function isArrayOf(value, isItem) {
    if (!Array.isArray(value)) {
        return false;
    }
    const items = value;
    return items.every(isItem);
}
function isString(value) {
    return typeof value === 'string';
}
function isNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
}
function isNullable(value, isValue) {
    return value === null || isValue(value);
}
function isSeasonValue(value) {
    return typeof value === 'string' && isSeason(value);
}
function isProductSpec(value) {
    return isRecord(value) && isString(value.name) && isString(value.value);
}
function isProductPackage(value) {
    return isRecord(value) && isString(value.label) && isString(value.contents) && isNumber(value.price);
}
/** Перевіряє всі поля моделі «Товар», зокрема вкладені масиви specs і packages. */
export function isProduct(value) {
    return isRecord(value)
        && isString(value.id)
        && isString(value.title)
        && isString(value.sku)
        && isString(value.category) && isCategory(value.category)
        && isNumber(value.price)
        && isNullable(value.oldPrice, isNumber)
        && isNullable(value.priceUnit, isString)
        && isNumber(value.stock)
        && isString(value.addedAt)
        && isString(value.image)
        && isString(value.imageAlt)
        && isString(value.summary)
        && isString(value.description)
        && typeof value.inStock === 'boolean'
        && isArrayOf(value.seasons, isSeasonValue)
        && isArrayOf(value.specs, isProductSpec)
        && isArrayOf(value.packages, isProductPackage);
}
export function isProductReview(value) {
    return isRecord(value)
        && isString(value.id)
        && isString(value.productId)
        && isString(value.authorName)
        && isNumber(value.rating) && isRating(value.rating)
        && isString(value.comment)
        && isString(value.createdAt);
}
/**
 * Список з тексту JSON. Узагальнена: функція-перевірка передається
 * параметром. Не масив - порожній список; некоректні елементи відкидаються.
 */
export function parseList(json, isItem) {
    const data = JSON.parse(json);
    if (!Array.isArray(data)) {
        return [];
    }
    const values = data;
    return values.filter(isItem);
}
/** Один об'єкт з тексту JSON або null, якщо форма неправильна. */
export function parseOne(json, isItem) {
    const data = JSON.parse(json);
    return isItem(data) ? data : null;
}
export function isPageResponse(value) {
    return isRecord(value)
        && isNumber(value.first)
        && (value.prev === null || isNumber(value.prev))
        && isNumber(value.pages)
        && isNumber(value.items)
        && Array.isArray(value.data);
}
/**
 * Сторінка з тексту відповіді. Номер поточної сторінки сервер не
 * передає: це prev + 1 або first. Некоректні елементи відкидаються;
 * не той формат (наприклад, масив замість об'єкта) - null.
 */
export function parsePageResponse(json, isItem) {
    const data = JSON.parse(json);
    if (!isPageResponse(data)) {
        return null;
    }
    const values = data.data;
    return {
        data: values.filter(isItem),
        page: data.prev === null ? data.first : data.prev + 1,
        pages: data.pages,
        total: data.items,
    };
}
//# sourceMappingURL=parse.js.map