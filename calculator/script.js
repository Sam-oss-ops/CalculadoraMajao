'use strict';

const form = document.getElementById('purchase-form');
const price = document.getElementById('unit-price');
const quantity = document.getElementById('quantity');
const shipping = document.getElementById('shipping');
const subtotal = document.getElementById('subtotal');
const prepCost = document.getElementById('prep-cost');
const boxOptions = [...document.querySelectorAll('input[name="shippingBox"]')];
const boxPrices = { small: 3.60, medium: 4.60, large: 5.60, 'extra-large': 6.60 };
function selectedBoxPrice() {
  const selected = boxOptions.find((option) => option.checked);
  return selected ? boxPrices[selected.value] : null;
}
function prepCenterCost(units, preparationRate) {
  // Una sola caja por lote; el costo unitario se obtiene dividiendo el total.
  const boxPrice = selectedBoxPrice();
  return boxPrice === null ? NaN : preparationRate * units + boxPrice;
}
const purchaseTotal = document.getElementById('purchase-total');
const accumulatedTotal = document.getElementById('accumulated-total');
const calculationError = document.getElementById('calculation-error');
const monetaryInputs = [price, shipping, prepCost];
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
  const inputs = [price, quantity, shipping, prepCost];
  const validity = new Map(inputs.map((input) => [input, validate(input)]));
  const value = (input) => validity.get(input) ? input.valueAsNumber : 0;
  const amount = value(price) * value(quantity);
  const purchase = amount + value(shipping);
  const preparation = value(prepCost) * value(quantity);
  const prepCenter = prepCenterCost(value(quantity), value(prepCost));
  const accumulated = purchase + prepCenter;
  const invalid = inputs.some((input) => input.validationMessage !== '');
  const overflow = [amount, purchase, ...(selectedBoxPrice() !== null ? [accumulated] : [])].some((total) =>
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

  const prepCenterReady = validity.get(quantity) && validity.get(prepCost)
    && Number.isFinite(prepCenter) && prepCenter <= Number.MAX_SAFE_INTEGER / 100;
  document.getElementById('prep-center-subtotal').value = prepCenterReady ? prepCenter.toFixed(2) : 'Pendiente';
  document.getElementById('prep-center-unit').value = prepCenterReady ? (prepCenter / value(quantity)).toFixed(2) : 'Pendiente';

  [[subtotal, amount], [purchaseTotal, purchase], [accumulatedTotal, accumulated]].forEach(([output, total]) => {
    output.value = output === accumulatedTotal && selectedBoxPrice() === null ? 'Pendiente' : invalid || overflow ? '0.00' : total.toLocaleString('en-US', {
      useGrouping: false,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  });
  const boxPrice = selectedBoxPrice();
  document.getElementById('box-status').textContent = boxPrice === null
    ? 'Selecciona una caja para calcular el costo total.'
    : `Caja seleccionada: $${boxPrice.toFixed(2)} USD por envío o lote.`;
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
  const investment = value(price) * units + value(shipping) + prepCenterCost(units, value(prepCost))
    + value(document.getElementById('amazon-shipping'));
  const acquisition = investment + value(storageUnit) * units;
  const lotCost = acquisition + (value(referenceFee) + value(fbaFee)) * units;
  return {investment, acquisition, lotCost};
}

function updateProfitability() {
  const namedInputs = [
    [price, 'Precio de compra'], [quantity, 'Cantidad'], [shipping, 'Envío al Prep Center'],
    [prepCost, 'Preparación por unidad'],
    ...logisticsInputs.map((input) => [input, document.querySelector(`label[for="${input.id}"]`).textContent]),
    ...(!manualStorage ? [[storageMonths, 'Meses estimados de almacenamiento']] : [])
  ];
  const essential = [price, quantity, prepCost, salePrice, fbaFee, referenceFee, storageUnit, document.getElementById('amazon-shipping'), ...(!manualStorage ? [monthlyStorage, storageMonths] : [])];
  const pending = namedInputs.filter(([input]) => essential.includes(input) && input.value === '').map(([, label]) => label);
  if (selectedBoxPrice() === null) pending.push('Selección de caja');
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
  const overflow = selectedBoxPrice() !== null && [acquisition, unitCommission, lotCost, revenue, unitCost, unitProfit, totalProfit]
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
  const investmentInputs = [price, quantity, prepCost, document.getElementById('amazon-shipping')];
  const investmentReady = selectedBoxPrice() !== null && ready(investmentInputs) && !shipping.validationMessage && units > 0 && safe(investment);
  const costsReady = selectedBoxPrice() !== null && ready(essential.filter((input) => input !== salePrice)) && !shipping.validationMessage
    && units > 0 && safe(lotCost) && !storageOverflow;
  put('amazon-total', costsReady ? format(lotCost) : 'Pendiente');
  put('highlight-unit-cost', costsReady ? format(unitCost) : 'Pendiente');
  put('highlight-investment', investmentReady ? format(investment) : 'Pendiente');
  put('estimated-revenue', ready([salePrice, quantity]) && units > 0 && safe(revenue) ? format(revenue) : 'Pendiente');
  [['unit-profit-card', unitProfit], ['total-profit-card', totalProfit], ['analysis-unit-profit', unitProfit], ['analysis-total-profit', totalProfit]]
    .forEach(([id, amount]) => color(id, complete ? amount : null));
}

boxOptions.forEach((option) => option.addEventListener('change', updateSubtotal));

document.getElementById('product-name').addEventListener('input', updateProfitability);
[...monetaryInputs, quantity].forEach((input) => input.addEventListener('input', updateSubtotal));
logisticsInputs.filter((input) => input !== storageUnit).forEach((input) => input.addEventListener('input', updateLogistics));
storageMonths.addEventListener('input', updateLogistics);
storageUnit.addEventListener('input', () => {
  manualStorage = storageUnit.value !== '' || storageUnit.validity.badInput;
  updateLogistics();
});
document.getElementById('use-recommended').addEventListener('click', () => {
  prepCost.value = '1.30';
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

// El calendario usa fechas civiles UTC y obtiene el día actual de Nueva York.
(() => {
  const day = 86400000;
  const date = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
  const nth = (y, m, weekday, n) => date(y, m, 1 + (weekday - date(y, m, 1).getUTCDay() + 7) % 7 + 7 * (n - 1));
  const last = (y, m, weekday) => { const end = date(y, m + 1, 0); return new Date(end - ((end.getUTCDay() - weekday + 7) % 7) * day); };
  const observed = (d) => new Date(d.getTime() + (d.getUTCDay() === 6 ? -day : d.getUTCDay() === 0 ? day : 0));
  const holidays = (y) => [
    ["New Year's Day", date(y, 1, 1), true],
    ['Martin Luther King Jr. Day', nth(y, 1, 1, 3), false],
    ["Washington's Birthday (Presidents Day)", nth(y, 2, 1, 3), false],
    ['Memorial Day', last(y, 5, 1), true],
    ['Juneteenth National Independence Day', date(y, 6, 19), false],
    ['Independence Day', date(y, 7, 4), true],
    ['Labor Day', nth(y, 9, 1, 1), true],
    ['Columbus Day', nth(y, 10, 1, 2), false],
    ['Veterans Day', date(y, 11, 11), false],
    ['Thanksgiving Day', nth(y, 11, 4, 4), true],
    ['Christmas Day', date(y, 12, 25), true]
  ].map(([name, actual, common]) => ({ name, actual, observed: observed(actual), common }));
  const formatter = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const format = (d) => { const s = formatter.format(d); return s.charAt(0).toUpperCase() + s.slice(1); };
  const impact = (h) => h.common ? 'Cierre empresarial habitual: muchas empresas pueden cerrar o tener horarios especiales. Confirma con el Prep Center.' : 'Cierre por confirmar: oficinas federales cerradas; consulta los horarios del Prep Center y transportistas.';
  const description = (h) => `${format(h.observed)}${h.actual.getTime() !== h.observed.getTime() ? ` (observado; fecha del feriado: ${format(h.actual)})` : ''}`;
  const next = document.getElementById('holiday-next');
  const details = document.getElementById('holiday-details');
  const days = document.getElementById('holiday-days');
  const toggle = document.getElementById('holiday-toggle');
  const previousPeriod = document.getElementById('holiday-prev');
  const nextPeriod = document.getElementById('holiday-next-period');
  const miamiTime = document.getElementById('miami-time');
  const miamiStatus = document.getElementById('miami-status');
  const miamiHoliday = document.getElementById('miami-holiday');
  // Días de la semana: 0 = domingo. Horas en formato de 24 horas.
  const prepSchedule = { workdays: [1, 2, 3, 4, 5], opensAt: 9, closesAt: 17 };
  const miamiZone = 'America/New_York';
  const miamiDateTime = new Intl.DateTimeFormat('en-US', {
    timeZone: miamiZone, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const miamiDisplayTime = new Intl.DateTimeFormat('en-US', {
    timeZone: miamiZone, hour: '2-digit', minute: '2-digit', hour12: true
  });
  function renderMiamiClock(now = new Date()) {
    const parts = miamiDateTime.formatToParts(now);
    const get = (type) => Number(parts.find((part) => part.type === type).value);
    const year = get('year');
    const today = date(year, get('month'), get('day'));
    const hour = get('hour');
    const isOpen = prepSchedule.workdays.includes(today.getUTCDay())
      && hour >= prepSchedule.opensAt && hour < prepSchedule.closesAt;
    miamiTime.textContent = miamiDisplayTime.format(now);
    miamiTime.dateTime = `${String(hour).padStart(2, '0')}:${String(get('minute')).padStart(2, '0')}`;
    miamiStatus.textContent = isOpen ? 'ABIERTO' : 'CERRADO';
    miamiStatus.classList.toggle('is-open', isOpen);
    miamiHoliday.hidden = ![year, year + 1].flatMap(holidays).some(
      ({ actual, observed }) => [actual.getTime(), observed.getTime()].includes(today.getTime())
    );
  }
  function tickMiamiClock() {
    const now = new Date();
    renderMiamiClock(now);
    setTimeout(tickMiamiClock, 60000 - (now.getTime() % 60000));
  }
  let periodOffset = 0;
  function render() {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    const today = date(get('year'), get('month'), get('day'));
    const all = [get('year') - 1, get('year'), get('year') + 1, get('year') + 2].flatMap(holidays);
    const upcoming = all.filter((h) => h.observed > today).sort((a, b) => a.observed - b.observed);
    const first = upcoming[0];
    const compactDate = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
    next.innerHTML = `<strong>PRÓXIMO FERIADO:</strong> ${first.name} · ${compactDate.format(first.observed)}`;
    const weekday = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'short' });
    const periodStart = new Date(today.getTime() + periodOffset * 14 * day);
    const periodEnd = new Date(periodStart.getTime() + 13 * day);
    const periodHolidays = [];
    for (let year = periodStart.getUTCFullYear() - 1; year <= periodEnd.getUTCFullYear() + 1; year++) periodHolidays.push(...holidays(year));
    previousPeriod.hidden = periodOffset === 0;
    days.innerHTML = Array.from({ length: 14 }, (_, i) => {
      const current = new Date(periodStart.getTime() + i * day);
      const holiday = periodHolidays.find((h) => h.observed.getTime() === current.getTime());
      const isToday = current.getTime() === today.getTime();
      const label = `${format(current)}${isToday ? ', hoy' : ''}${holiday ? `, ${holiday.name} (observado)` : ''}`;
      return `<div class="holiday-day${isToday ? ' is-today' : ''}${holiday ? ' is-holiday' : ''}" aria-label="${label}" title="${label}">${weekday.format(current).replace('.', '')}<span>${current.getUTCDate()}</span></div>`;
    }).join('');
    details.innerHTML = `<strong>${first.name}</strong><p>${description(first)} · Federal</p><p>${impact(first)}</p><p>Los cierres privados no son obligatorios. Confirma los horarios con el Prep Center y los transportistas.</p>`;
  }
  previousPeriod.addEventListener('click', () => { if (periodOffset > 0) { periodOffset--; render(); } });
  nextPeriod.addEventListener('click', () => { periodOffset++; render(); });
  toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!expanded));
    details.hidden = expanded;
    toggle.textContent = expanded ? 'Ver detalles' : 'Ocultar detalles';
    render();
  });
  render();
  tickMiamiClock();
  setInterval(render, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      render();
      renderMiamiClock();
    }
  });
})();
