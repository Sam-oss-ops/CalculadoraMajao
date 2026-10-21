'use strict';

const form = document.getElementById('purchase-form');
const price = document.getElementById('unit-price');
const quantity = document.getElementById('quantity');
const shipping = document.getElementById('shipping');
const subtotal = document.getElementById('subtotal');
const prepCost = document.getElementById('prep-cost');
const boxCost = document.getElementById('box-cost');
const purchaseTotal = document.getElementById('purchase-total');
const accumulatedTotal = document.getElementById('accumulated-total');
const calculationError = document.getElementById('calculation-error');
const monetaryInputs = [price, shipping, prepCost, boxCost];
const logisticsInputs = ['amazon-shipping', 'reference-fee', 'fba-fee', 'monthly-storage', 'storage-unit', 'sale-price'].map((id) => document.getElementById(id));
const fbaFee = document.getElementById('fba-fee');
const salePrice = document.getElementById('sale-price');
const referenceFee = document.getElementById('reference-fee');
const monthlyStorage = document.getElementById('monthly-storage');
const storageUnit = document.getElementById('storage-unit');
const storageMonths = document.getElementById('storage-months');
let manualStorage = false;
let storageOverflow = false;
const prepQuantity = document.getElementById('prep-quantity');
const prepSubtotal = document.getElementById('prep-subtotal');
const prepCalculation = document.getElementById('prep-calculation');

function validate(input) {
  const error = document.getElementById(`${input.id}-error`);
  const value = input.valueAsNumber;
  let message = '';

  if (input.validity.badInput) {
    message = 'Introduce un número válido.';
  } else if (input.value !== '') {
    if (!Number.isFinite(value)) {
      message = 'Introduce un número válido.';
    } else if (input === quantity && (!Number.isSafeInteger(value) || value <= 0)) {
      message = 'La cantidad debe ser un entero mayor que cero.';
    } else if (input === price && value <= 0) {
      message = 'El precio debe ser mayor que cero.';
    } else if (value < 0) {
      message = 'El importe debe ser mayor o igual a cero.';
    }
  }

  input.setCustomValidity(message);
  input.setAttribute('aria-invalid', String(Boolean(message)));
  error.textContent = message;
  return input.value !== '' && !message;
}

function updateSubtotal() {
  const inputs = [price, quantity, shipping, prepCost, boxCost];
  const validity = new Map(inputs.map((input) => [input, validate(input)]));
  const value = (input) => validity.get(input) ? input.valueAsNumber : 0;
  const amount = value(price) * value(quantity);
  const purchase = amount + value(shipping);
  const preparation = value(prepCost) * value(quantity);
  const accumulated = purchase + preparation + value(boxCost);
  const invalid = inputs.some((input) => input.validationMessage !== '');
  const overflow = [amount, purchase, accumulated].some((total) =>
    !Number.isFinite(total) || total > Number.MAX_SAFE_INTEGER / 100);

  calculationError.textContent = overflow
    ? 'Los importes son demasiado grandes para calcular con precisión. Reduce los valores.'
    : invalid ? 'Corrige los campos indicados para calcular los subtotales.' : '';

  prepQuantity.value = String(value(quantity));
  const validPreparation = !quantity.validationMessage && !prepCost.validationMessage
    && Number.isFinite(preparation) && preparation <= Number.MAX_SAFE_INTEGER / 100;
  prepSubtotal.value = validPreparation ? preparation.toLocaleString('en-US', {
    useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2
  }) : '0.00';
  prepCalculation.textContent = validPreparation
    ? `${value(quantity)} unidades × $${value(prepCost).toLocaleString('en-US', {
      useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2
    })}`
    : 'Corrige la cantidad o el costo de preparación.';

  [[subtotal, amount], [purchaseTotal, purchase], [accumulatedTotal, accumulated]].forEach(([output, total]) => {
    output.value = invalid || overflow ? '0.00' : total.toLocaleString('en-US', {
      useGrouping: false,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  });
  updateLogistics();
}

function updateLogistics() {
  syncStorage();
  logisticsInputs.forEach(validate);
  document.getElementById('logistics-error').textContent = storageOverflow ? 'El almacenamiento calculado excede el rango permitido. Reduce el costo mensual o los meses.' : '';
  updateProfitability();
}

function syncStorage() {
  validate(monthlyStorage);
  validate(storageMonths);
  storageOverflow = false;
  if (!manualStorage) {
    const ready = [monthlyStorage, storageMonths].every((input) => input.value !== '' && !input.validationMessage);
    const amount = ready ? monthlyStorage.valueAsNumber * storageMonths.valueAsNumber : 0;
    storageOverflow = ready && (!Number.isFinite(amount) || amount > Number.MAX_SAFE_INTEGER / 100);
    storageUnit.value = ready && !storageOverflow ? amount.toFixed(2) : '';
  }
  document.getElementById('storage-mode').textContent = manualStorage
    ? 'Importe manual: sustituye al calculado. Vacía el campo para volver a mensual × meses.'
    : 'Calculado automáticamente: mensual × meses. Puedes editarlo para usar un importe manual.';
}

function calculateCosts() {
  const value = (input) => input.value !== '' && !input.validationMessage ? input.valueAsNumber : 0;
  const units = value(quantity);
  const investment = value(price) * units + value(shipping) + value(prepCost) * units + value(boxCost)
    + value(document.getElementById('amazon-shipping'));
  const acquisition = investment + value(storageUnit) * units;
  const lotCost = acquisition + (value(referenceFee) + value(fbaFee)) * units;
  return {investment, acquisition, lotCost};
}

function updateProfitability() {
  const namedInputs = [
    [price, 'Precio de compra'], [quantity, 'Cantidad'], [shipping, 'Envío al Prep Center'],
    [prepCost, 'Preparación por unidad'], [boxCost, 'Costo de la caja'],
    ...logisticsInputs.map((input) => [input, document.querySelector(`label[for="${input.id}"]`).textContent]),
    ...(!manualStorage ? [[storageMonths, 'Meses estimados de almacenamiento']] : [])
  ];
  const essential = [price, quantity, prepCost, boxCost, salePrice, fbaFee, referenceFee, storageUnit, document.getElementById('amazon-shipping'), ...(!manualStorage ? [monthlyStorage, storageMonths] : [])];
  const pending = namedInputs.filter(([input]) => essential.includes(input) && input.value === '').map(([, label]) => label);
  const invalid = namedInputs.filter(([input]) => {
    if (manualStorage && input === monthlyStorage) return false;
    validate(input);
    return Boolean(input.validationMessage);
  }).map(([, label]) => label);
  const format = (amount) => `${(Object.is(amount, -0) ? 0 : amount).toLocaleString('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false
  })} USD`;
  const put = (id, text) => { document.getElementById(id).textContent = text; };
  const known = (input) => input.value !== '' && !input.validationMessage;
  const value = (input) => known(input) ? input.valueAsNumber : 0;
  const color = (id, amount) => {
    const element = document.getElementById(id);
    element.classList.toggle('is-positive', amount !== null && amount > 0);
    element.classList.toggle('is-negative', amount !== null && amount < 0);
  };
  put('analysis-name', document.getElementById('product-name').value.trim() || 'Sin nombre');
  put('analysis-quantity', known(quantity) ? String(quantity.valueAsNumber) : 'Pendiente');
  [['analysis-sale', salePrice], ['analysis-purchase', price], ['analysis-fba', fbaFee]].forEach(([id, input]) => put(id, known(input) ? format(input.valueAsNumber) : 'Pendiente'));

  const units = value(quantity);
  const unitCommission = value(referenceFee);
  const {investment, acquisition, lotCost} = calculateCosts();
  const revenue = value(salePrice) * units;
  const unitCost = units > 0 ? lotCost / units : 0;
  const unitProfit = value(salePrice) - unitCost;
  const totalProfit = revenue - lotCost;
  const overflow = [acquisition, unitCommission, lotCost, revenue, unitCost, unitProfit, totalProfit]
    .some((amount) => !Number.isFinite(amount) || Math.abs(amount) > Number.MAX_SAFE_INTEGER / 100);
  const complete = pending.length === 0 && invalid.length === 0 && !overflow && !storageOverflow && units > 0;
  const status = complete ? 'Estimación calculada con los datos ingresados.' : 'Estimación incompleta.';
  put('profit-status', status
    + (pending.length ? ` Datos pendientes: ${pending.join(', ')}.` : '')
    + (invalid.length ? ` Corrige: ${invalid.join(', ')}.` : '')
    + (overflow ? ' Reduce los valores: exceden el rango de cálculo preciso.' : ''));
  const results = [
    ['analysis-acquisition', units > 0 ? acquisition / units : 0], ['analysis-commission', unitCommission],
    ['analysis-unit-cost', unitCost], ['analysis-revenue', revenue], ['analysis-lot-cost', lotCost],
    ['analysis-unit-profit', unitProfit], ['analysis-total-profit', totalProfit],
    ['highlight-unit-profit', unitProfit], ['highlight-total-profit', totalProfit]
  ];
  results.forEach(([id, amount]) => put(id, complete ? format(amount) : 'Pendiente'));
  const safe = (amount) => Number.isFinite(amount) && Math.abs(amount) <= Number.MAX_SAFE_INTEGER / 100;
  const ready = (inputs) => inputs.every((input) => known(input));
  const investmentInputs = [price, quantity, prepCost, boxCost, document.getElementById('amazon-shipping')];
  const investmentReady = ready(investmentInputs) && !shipping.validationMessage && units > 0 && safe(investment);
  const costsReady = ready(essential.filter((input) => input !== salePrice)) && !shipping.validationMessage
    && units > 0 && safe(lotCost) && !storageOverflow;
  put('amazon-total', costsReady ? format(lotCost) : 'Pendiente');
  put('highlight-unit-cost', costsReady ? format(unitCost) : 'Pendiente');
  put('highlight-investment', investmentReady ? format(investment) : 'Pendiente');
  put('estimated-revenue', ready([salePrice, quantity]) && units > 0 && safe(revenue) ? format(revenue) : 'Pendiente');
  [['unit-profit-card', unitProfit], ['total-profit-card', totalProfit], ['analysis-unit-profit', unitProfit], ['analysis-total-profit', totalProfit]]
    .forEach(([id, amount]) => color(id, complete ? amount : null));
}

document.getElementById('product-name').addEventListener('input', updateProfitability);
[...monetaryInputs, quantity].forEach((input) => input.addEventListener('input', updateSubtotal));
logisticsInputs.filter((input) => input !== storageUnit).forEach((input) => input.addEventListener('input', updateLogistics));
storageMonths.addEventListener('input', updateLogistics);
storageUnit.addEventListener('input', () => {
  manualStorage = storageUnit.value !== '' || storageUnit.validity.badInput;
  updateLogistics();
});
document.getElementById('use-recommended').addEventListener('click', () => {
  prepCost.value = '1.50';
  updateSubtotal();
});

// Normaliza la presentación de los importes al terminar de editarlos.
[...monetaryInputs, ...logisticsInputs].forEach((input) => {
  input.addEventListener('blur', () => {
    if (validate(input)) {
      input.value = input.valueAsNumber.toFixed(2);
      updateSubtotal();
    }
  });
});

form.addEventListener('submit', (event) => event.preventDefault());
updateSubtotal();
