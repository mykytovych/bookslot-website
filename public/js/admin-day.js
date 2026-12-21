import {
  addDays, api, el, formatPrice, shopNow, shopToday, showMessage, weekdayOf,
} from './common.js';
import { bookingRow } from './booking-card.js';

const minuteHeight = 1.2;
const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

async function bookingsOf(date) {
  const items = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
    const result = await api('GET', `/bookings?dateFrom=${date}&dateTo=${date}&limit=50&page=${page}`);
    items.push(...result.items);
    ({ totalPages } = result);
  }
  return items;
}

/** One working day: figures and a timeline for every master. Returns a function that reloads it. */
export async function dayView(container, message, { onChange }) {
  const masters = await api('GET', '/masters');
  const hours = masters.flatMap((master) => master.schedule);
  const opens = Math.floor(Math.min(...hours.map((h) => toMinutes(h.start))) / 60) * 60;
  const closes = Math.ceil(Math.max(...hours.map((h) => toMinutes(h.end))) / 60) * 60;
  const top = (time) => `${(toMinutes(time) - opens) * minuteHeight}px`;
  const height = (from, to) => `${(toMinutes(to) - toMinutes(from)) * minuteHeight}px`;

  const dateInput = el('input', { type: 'date', id: 'day-date', value: shopToday() });
  const figures = el('dl', { className: 'figures', id: 'day-figures' });
  const day = el('div', { className: 'day', id: 'day' });
  day.style.setProperty('--masters', masters.length);
  day.style.setProperty('--hour', `${60 * minuteHeight}px`);

  const goTo = (label, getDate) => {
    const button = el('button', { className: 'secondary' }, label);
    button.addEventListener('click', () => {
      dateInput.value = getDate();
      show();
    });
    return button;
  };
  container.replaceChildren(
    el(
      'div',
      { className: 'day-bar' },
      goTo('Previous', () => addDays(dateInput.value || shopToday(), -1)),
      el('label', {}, 'Date ', dateInput),
      goTo('Next', () => addDays(dateInput.value || shopToday(), 1)),
      goTo('Today', shopToday),
    ),
    figures,
    el('div', { className: 'day-scroll' }, day),
  );

  function openVisit(booking) {
    const error = el('div', { className: 'message error', role: 'alert' });
    const close = el('button', { className: 'secondary' }, 'Close');
    const dialog = el('dialog', { 'aria-label': `Booking ${booking.id}` });
    const onDone = async (text) => {
      dialog.close();
      await show();
      onChange();
      showMessage(message, text, 'success');
    };
    dialog.append(error, bookingRow(booking, { isAdmin: true, message: error, onDone }), close);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  function column(master, date, bookings) {
    const node = el('div', { className: 'column' });
    node.style.height = `${(closes - opens) * minuteHeight}px`;
    const work = master.schedule.find(({ weekday }) => weekday === weekdayOf(date));
    if (work) {
      const open = el('div', { className: 'open' });
      open.style.top = top(work.start);
      open.style.height = height(work.start, work.end);
      node.append(open);
    }
    for (const booking of bookings.filter((b) => b.master.id === master.id)) {
      const visit = el(
        'button',
        { className: `visit ${booking.status}`, title: `${booking.startTime}-${booking.endTime}` },
        el('b', {}, `${booking.startTime} ${booking.service.name}`),
        `${booking.client.name}, ${booking.status}`,
      );
      visit.style.top = top(booking.startTime);
      visit.style.height = `calc(${height(booking.startTime, booking.endTime)} - 2px)`;
      visit.addEventListener('click', () => openVisit(booking));
      node.append(visit);
    }
    const [today, now] = shopNow().split(' ');
    if (date === today && toMinutes(now) >= opens && toMinutes(now) <= closes) {
      const line = el('div', { className: 'now', title: `Now ${now}` });
      line.style.top = top(now);
      node.append(line);
    }
    return node;
  }

  let lastRequest = 0;

  async function show() {
    const date = dateInput.value;
    if (!date) return;
    const request = ++lastRequest;
    showMessage(message, '');
    try {
      const all = await bookingsOf(date);
      if (request !== lastRequest) return; // Another day has already been chosen
      const active = all.filter((booking) => booking.status !== 'cancelled');
      const figure = (label, value) => el('div', {}, el('dt', {}, label), el('dd', {}, String(value)));
      figures.replaceChildren(
        figure('visits', active.length),
        figure('waiting for confirmation', active.filter((b) => b.status === 'created').length),
        figure('cancelled', all.length - active.length),
        figure('total price of visits', formatPrice(active.reduce((sum, b) => sum + b.finalPrice, 0))),
      );
      const scale = el('div', { className: 'hours' });
      for (let at = opens; at <= closes; at += 60) {
        const label = el('span', {}, `${at / 60}:00`);
        label.style.top = `${(at - opens) * minuteHeight}px`;
        scale.append(label);
      }
      day.replaceChildren(
        el('span'),
        ...masters.map((master) => el('h3', {}, master.name)),
        scale,
        ...masters.map((master) => column(master, date, active)),
      );
    } catch (error) {
      showMessage(message, error.message);
    }
  }

  dateInput.addEventListener('change', show);
  await show();
  return show;
}
