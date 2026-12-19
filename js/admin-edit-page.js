/**
 * Точка входу сторінки редагування: товар завантажується з сервісу за
 * параметром id (з повтором - це читання), форма заповнюється, а під час
 * збереження надсилається PATCH лише зі зміненими полями.
 */
import { readMockOptions } from './mock-service.js';
import { createService } from './create-service.js';
import { readDataSource } from './config.js';
import { requireElement } from './dom.js';
import { parseId } from './collection.js';
import { readItemId } from './details.js';
import { NotFoundError } from './errors.js';
import { describeError } from './load-state.js';
import { DEFAULT_RETRY, retry } from './retry.js';
import { PRODUCT_DEPENDENCIES, PRODUCT_RULES } from './validators.js';
import { clearFormErrors, connectErrorSummary, connectLiveValidation, renderErrorSummary, reportInvalidField, toLookup, validateForm, } from './form-validation.js';
import { formDataToItem, imageNameFromFile, readFormValues } from './form-data.js';
import { fillItemForm, setPending } from './form-state.js';
import { diffItem, isEmptyPatch } from './item-diff.js';
import { todayIso } from './dates.js';
const SITE_NAME = 'Грядка';
const RULES = toLookup(PRODUCT_RULES);
const DEPENDENCIES = toLookup(PRODUCT_DEPENDENCIES);
const PARSE_ERROR = 'Значення поля не відповідає моделі даних. Оберіть значення зі списку й надішліть форму ще раз.';
const service = createService(readDataSource(new URL(window.location.href)), readMockOptions(window.location.search));
const content = requireElement('#edit-content', HTMLDivElement);
const notFound = requireElement('#edit-not-found', HTMLElement);
const heading = requireElement('#edit-title', HTMLHeadingElement);
const breadcrumb = requireElement('.breadcrumbs__current', HTMLAnchorElement);
const form = requireElement('#product-edit-form', HTMLFormElement);
const summary = requireElement('#product-edit-form-errors', HTMLDivElement);
const status = requireElement('#product-edit-form-status', HTMLParagraphElement);
// Товар, з яким порівнюються зміни; після збереження - об'єкт, який повернув сервер
let original = null;
let products = [];
function showNotFound() {
    content.hidden = true;
    notFound.hidden = false;
    breadcrumb.textContent = 'Позицію не знайдено';
    document.title = `Позицію не знайдено — ${SITE_NAME}`;
}
function showProduct(product) {
    original = product;
    heading.textContent = `Редагування: ${product.title}`;
    breadcrumb.textContent = product.title;
    breadcrumb.href = window.location.href;
    document.title = `Редагування: ${product.title} — ${SITE_NAME}`;
    fillItemForm(form, product);
}
function buildContext() {
    // currentId: товар, що редагується, не вважається дублікатом власної назви
    return { items: products, currentId: original?.id ?? null, today: todayIso(new Date()), values: readFormValues(form) };
}
/** Дані форми як повний новий товар; полів, яких немає у формі, - з вихідного товару. */
function readEdited(product) {
    const formData = new FormData(form);
    const file = formData.get('image');
    const newImage = file instanceof File && file.size > 0 ? imageNameFromFile(file.name) : product.image;
    const result = formDataToItem(formData, newImage);
    if (!result.ok) {
        status.textContent = '';
        reportInvalidField(form, result.field, PARSE_ERROR);
        return null;
    }
    return { ...result.item, specs: product.specs, packages: product.packages };
}
async function save(product, edited) {
    const patch = diffItem(product, edited);
    if (isEmptyPatch(patch)) {
        status.textContent = 'Змін немає.';
        return;
    }
    setPending(form, status, true, 'Збереження…');
    try {
        showProduct(await service.updateProduct(product.id, patch));
        setPending(form, status, false, `Зміни збережено: ${Object.keys(patch).join(', ')}.`);
    }
    catch (error) {
        console.error(error);
        if (error instanceof NotFoundError) {
            setPending(form, status, false);
            showNotFound();
            return;
        }
        // Запит зміни не повторюється автоматично: користувач повторить сам
        setPending(form, status, false, `Не вдалося зберегти зміни. ${describeError(error).message}`);
    }
}
form.noValidate = true;
form.classList.add('form--enhanced');
connectErrorSummary(summary);
connectLiveValidation(form, { rules: RULES, dependencies: DEPENDENCIES, getContext: buildContext });
form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (original === null) {
        return;
    }
    const errors = validateForm(form, RULES, buildContext());
    renderErrorSummary(summary, errors);
    if (errors.length > 0) {
        status.textContent = '';
        summary.focus();
        return;
    }
    const edited = readEdited(original);
    if (edited !== null) {
        void save(original, edited);
    }
});
// «Скасувати зміни» повертає дані товару, а не порожні поля з атрибутів
form.addEventListener('reset', (event) => {
    event.preventDefault();
    if (original !== null) {
        fillItemForm(form, original);
    }
    clearFormErrors(form);
    renderErrorSummary(summary, []);
    status.textContent = '';
});
async function start() {
    const rawId = readItemId(window.location.search);
    const id = rawId === null ? null : parseId(rawId);
    if (id === null) {
        showNotFound();
        return;
    }
    setPending(form, status, true, 'Завантаження товару…');
    try {
        const [product, items] = await Promise.all([
            retry(() => service.getProduct(id), DEFAULT_RETRY),
            retry(() => service.getProducts(), DEFAULT_RETRY),
        ]);
        products = items;
        showProduct(product);
        setPending(form, status, false, '');
        status.textContent = '';
    }
    catch (error) {
        setPending(form, status, false);
        if (error instanceof NotFoundError) {
            showNotFound();
            return;
        }
        console.error(error);
        status.textContent = `Не вдалося завантажити товар. ${describeError(error).message}`;
    }
}
void start();
//# sourceMappingURL=admin-edit-page.js.map