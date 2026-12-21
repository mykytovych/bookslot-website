import {
  $, api, clearErrors, el, formatDate, formatPrice, initPage, shopToday, showErrors,
} from './common.js';
import { slotPicker } from './slots.js';

await initPage({ role: 'client' });

const form = $('#booking-form');
const message = $('#message');
const fields = form.elements;
let time = null;
let discountPrice = null;

const [services, masters] = await Promise.all([api('GET', '/services'), api('GET', '/masters')]);
fields.serviceId.append(
  ...services.map((s) =>
    el('option', { value: s.id }, `${s.name} (${s.durationMin} min, ${formatPrice(s.price)})`),
  ),
);
fields.masterId.append(...masters.map((m) => el('option', { value: m.id }, m.name)));
fields.date.min = shopToday();
fields.date.value = shopToday();

const loadSlots = slotPicker($('#slots'), $('#slots-hint'), (picked) => {
  time = picked;
  $('#submit').disabled = !time;
  showSummary();
});

function showSummary() {
  const service = services.find((s) => s.id === Number(fields.serviceId.value));
  $('#summary').textContent = time
    ? `${service.name}, ${formatDate(fields.date.value)} at ${time}, ${formatPrice(discountPrice ?? service.price)}`
    : '';
}

async function checkPromo() {
  const code = fields.promoCode.value.trim();
  const hint = $('#promo-hint');
  discountPrice = null;
  hint.textContent = '';
  if (code) {
    try {
      const promo = await api('POST', '/promo-codes/check', {
        code,
        serviceId: Number(fields.serviceId.value),
      });
      discountPrice = promo.finalPrice;
      hint.textContent = `-${promo.discountPercent}%: ${formatPrice(promo.finalPrice)} instead of ${formatPrice(promo.price)}`;
    } catch (error) {
      hint.textContent = error.details[0]?.message ?? error.message;
    }
  }
  showSummary();
}
fields.promoCode.addEventListener('change', checkPromo);
fields.serviceId.addEventListener('change', checkPromo);

function refresh() {
  const { serviceId, masterId, date } = Object.fromEntries(new FormData(form));
  return loadSlots(
    serviceId && masterId && date
      ? `/masters/${masterId}/slots?date=${date}&serviceId=${serviceId}`
      : null,
  );
}

for (const name of ['serviceId', 'masterId', 'date']) {
  fields[name].addEventListener('change', () => {
    clearErrors(form, message);
    refresh();
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!time) return;
  clearErrors(form, message);
  $('#submit').disabled = true;
  try {
    await api('POST', '/bookings', {
      serviceId: Number(fields.serviceId.value),
      masterId: Number(fields.masterId.value),
      date: fields.date.value,
      time,
      promoCode: fields.promoCode.value.trim() || undefined,
    });
    location.href = '/bookings?booked';
  } catch (error) {
    showErrors(form, message, error);
    await refresh();
  }
});

await refresh();
