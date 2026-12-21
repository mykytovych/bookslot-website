import {
  $, addDays, api, clearErrors, el, formatPrice, initPage, loginUrl, masterPhoto, relativeDay,
  shopToday, showErrors, weekDays, weekdayOf,
} from './common.js';
import { nextFree, slotPicker, worksOn } from './slots.js';

const user = await initPage({ role: 'client', guests: true });

const form = $('#booking-form');
const message = $('#message');
const fields = form.elements;
const wanted = new URLSearchParams(location.search);
let time = null;
let discount = null;

const [services, masters] = await Promise.all([api('GET', '/services'), api('GET', '/masters')]);

function choice(name, item, selectedId, ...content) {
  const checked = item.id === selectedId;
  return el(
    'label',
    { className: 'choice' },
    el('input', { type: 'radio', name, value: item.id, checked }),
    el('span', {}, ...content),
  );
}
const idOr = (list, id) => (list.find((item) => item.id === Number(id)) ?? list[0])?.id;

const firstService = idOr(services, wanted.get('service'));
$('#services').append(
  ...services.map((s) =>
    choice(
      'serviceId', s, firstService,
      el('span', {}, el('b', {}, s.name), el('small', {}, `${s.durationMin} min, ${formatPrice(s.price)}`)),
    ),
  ),
);
const firstMaster = idOr(masters, wanted.get('master'));
$('#masters').append(
  ...masters.map((m) =>
    choice(
      'masterId', m, firstMaster,
      masterPhoto({ ...m, name: '' }), // The name is written next to the photo
      el('span', {}, el('b', {}, m.name), el('small', {}, m.bio)),
    ),
  ),
);

const service = () => services.find((s) => s.id === Number(form.serviceId.value));
const master = () => masters.find((m) => m.id === Number(form.masterId.value));

fields.date.min = shopToday();
$('#promo-field').hidden = !user;

function showSummary() {
  const row = (label, value) => el('div', {}, el('dt', {}, label), el('dd', {}, value));
  const { price } = service();
  $('#summary').replaceChildren(
    row('Service', service().name),
    row('Master', master().name),
    row('Date', fields.date.value ? relativeDay(fields.date.value) : 'Not chosen'),
    row('Time', time ?? 'Not chosen'),
  );
  $('#total').replaceChildren(
    ...(discount ? [el('small', {}, el('s', {}, String(price))), ' '] : []),
    formatPrice(discount?.finalPrice ?? price),
  );
  $('#submit').disabled = !time;
  $('#submit').textContent = user ? 'Book this visit' : 'Log in to book';
}

function showDays() {
  $('#days').replaceChildren(
    ...Array.from({ length: 14 }, (_, index) => {
      const date = addDays(shopToday(), index);
      const button = el(
        'button',
        {
          type: 'button',
          disabled: !worksOn(master(), date),
          'aria-pressed': String(date === fields.date.value),
          'aria-label': relativeDay(date),
        },
        index === 0 ? 'Today' : weekDays[weekdayOf(date) - 1],
        el('b', {}, String(Number(date.slice(8)))),
      );
      button.addEventListener('click', () => chooseDate(date));
      return button;
    }),
  );
}

const loadSlots = slotPicker($('#slots'), $('#slots-hint'), (picked) => {
  time = picked;
  showSummary();
});

function chooseDate(date, wantedTime) {
  const scroll = $('#days').scrollLeft;
  fields.date.value = date;
  showDays();
  $('#days').scrollLeft = scroll;
  return loadSlots(
    date ? `/masters/${master().id}/slots?date=${date}&serviceId=${service().id}` : null,
    wantedTime,
  );
}

async function checkPromo() {
  const code = fields.promoCode.value.trim();
  const hint = $('#promo-hint');
  discount = null;
  hint.textContent = '';
  if (code) {
    try {
      discount = await api('POST', '/promo-codes/check', { code, serviceId: service().id });
      hint.textContent = `${discount.code} gives ${discount.discountPercent}% off`;
    } catch (error) {
      hint.textContent = error.details[0]?.message ?? error.message;
    }
  }
  showSummary();
}

/** Keeps the chosen date while the new master works on it, otherwise finds the nearest free day. */
async function chooseMaster() {
  const chosen = master();
  if (fields.date.value && worksOn(chosen, fields.date.value)) return chooseDate(fields.date.value);
  const free = await nextFree(chosen, service().id);
  if (master() === chosen) await chooseDate(free?.date ?? shopToday());
}

form.addEventListener('change', ({ target }) => {
  clearErrors(form, message);
  if (target.name === 'serviceId') {
    chooseDate(fields.date.value, time);
    checkPromo();
  }
  if (target.name === 'masterId') chooseMaster();
  if (target.name === 'date') chooseDate(target.value);
  if (target.name === 'promoCode') checkPromo();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!time) return;
  const date = fields.date.value;
  if (!user) {
    const visit = new URLSearchParams({ service: service().id, master: master().id, date, time });
    location.href = loginUrl(`/book?${visit}`);
    return;
  }
  clearErrors(form, message);
  $('#submit').disabled = true;
  try {
    await api('POST', '/bookings', {
      serviceId: service().id,
      masterId: master().id,
      date,
      time,
      promoCode: fields.promoCode.value.trim() || undefined,
    });
    location.href = '/bookings?booked';
  } catch (error) {
    showErrors(form, message, error);
    await chooseDate(date);
  }
});

if (services.length === 0) {
  form.hidden = true;
  message.textContent = 'There are no services to book right now';
} else if (/^\d{4}-\d{2}-\d{2}$/.test(wanted.get('date') ?? '') && wanted.get('date') >= shopToday()) {
  await chooseDate(wanted.get('date'), wanted.get('time'));
} else {
  await chooseMaster();
}
