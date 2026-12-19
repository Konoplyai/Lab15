/**
 * Точка входу сторінки адміністрування: форма додавання товару.
 * Після валідації товар надсилається на сервер (POST); id призначає
 * сервер, і користувача переводять на сторінку деталей нового товару.
 */
import { readMockOptions } from './mock-service.js';
import { createService } from './create-service.js';
import { readDataSource } from './config.js';
import { describeError } from './load-state.js';
import { DEFAULT_RETRY, retry } from './retry.js';
import { setPending } from './form-state.js';
import { buildDetailsUrl } from './format.js';
import { requireElement } from './dom.js';
import { PRODUCT_DEPENDENCIES, PRODUCT_RULES } from './validators.js';
import {
  clearFormErrors,
  connectErrorSummary,
  connectLiveValidation,
  renderErrorSummary,
  reportInvalidField,
  toLookup,
  validateForm,
} from './form-validation.js';
import type { RuleContext } from './form-validation.js';
import { formDataToItem, imageNameFromFile, readFormValues } from './form-data.js';
import { hidePreview } from './preview.js';
import { todayIso } from './dates.js';
import type { NewProduct, Product } from './types/product.js';

const RULES = toLookup(PRODUCT_RULES);
const DEPENDENCIES = toLookup(PRODUCT_DEPENDENCIES);
const PARSE_ERROR = 'Значення поля не відповідає моделі даних. Оберіть значення зі списку й надішліть форму ще раз.';

const form = requireElement('#product-form', HTMLFormElement);
const summary = requireElement('#product-form-errors', HTMLDivElement);
const status = requireElement('#product-form-status', HTMLParagraphElement);
const preview = requireElement('#product-form-preview', HTMLElement);

// Скрипт бере показ помилок на себе; без скрипта працює вбудована валідація
form.noValidate = true;
form.classList.add('form--enhanced');
connectErrorSummary(summary);

const service = createService(readDataSource(new URL(window.location.href)), readMockOptions(window.location.search));

// Унікальність назви (ЛР 10) перевіряється за списком товарів із сервісу
let products: readonly Product[] = [];
void retry(() => service.getProducts(), DEFAULT_RETRY)
  .then((items) => {
    products = items;
  })
  .catch((error: unknown) => {
    console.error(error);
  });

function buildContext(): RuleContext {
  return { items: products, currentId: null, today: todayIso(new Date()), values: readFormValues(form) };
}

/**
 * Песимістичне оновлення: результат показується лише після відповіді
 * сервера. Запит зміни не повторюється автоматично - повторений POST
 * міг би створити дублікат; у разі невдачі користувач повторить сам.
 */
async function createProduct(item: NewProduct): Promise<void> {
  setPending(form, status, true, 'Збереження…');
  try {
    const created = await service.createProduct(item);
    const url = new URL(buildDetailsUrl(created.id, window.location.href));
    url.searchParams.set('notice', 'created');
    window.location.assign(url);
  } catch (error) {
    console.error(error);
    setPending(form, status, false, `Не вдалося додати товар. ${describeError(error).message}`);
    return;
  }
  setPending(form, status, false);
}

connectLiveValidation(form, { rules: RULES, dependencies: DEPENDENCIES, getContext: buildContext });

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const errors = validateForm(form, RULES, buildContext());
  renderErrorSummary(summary, errors);
  if (errors.length > 0) {
    status.textContent = '';
    summary.focus();
    return;
  }
  const formData = new FormData(form);
  // get() повертає string | File | null: файл звужується instanceof File
  const file = formData.get('image');
  const image = file instanceof File ? imageNameFromFile(file.name) : 'image-new';
  const result = formDataToItem(formData, image);
  if (!result.ok) {
    status.textContent = '';
    reportInvalidField(form, result.field, PARSE_ERROR);
    return;
  }
  void createProduct(result.item);
});

form.addEventListener('reset', () => {
  clearFormErrors(form);
  renderErrorSummary(summary, []);
  hidePreview(preview);
  status.textContent = '';
});
