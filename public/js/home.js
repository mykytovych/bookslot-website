import {
  $, api, el, formatPrice, initPage, masterPhoto, relativeDay, shopToday, showMessage, weekDays, weekdayOf,
} from './common.js';
import { nextFree } from './slots.js';

function serviceRow(service, canBook) {
  return el(
    'li',
    {},
    el(
      'div',
      {},
      el('h3', {}, service.name),
      el('p', { className: 'muted' }, `${service.description}, ${service.durationMin} min`),
    ),
    el('span', { className: 'price' }, formatPrice(service.price)),
    canBook
      ? el('a', { className: 'button secondary', href: `/book?service=${service.id}`, 'aria-label': `Book ${service.name}` }, 'Book')
      : null,
  );
}

function masterCard(master, canBook) {
  const today = weekdayOf(shopToday());
  return el(
    'article',
    { className: 'master' },
    masterPhoto(master),
    el('h3', {}, master.name),
    el('p', {}, master.bio),
    el(
      'ul',
      { className: 'week', 'aria-label': 'Working days' },
      ...weekDays.map((day, index) => {
        const works = master.schedule.some(({ weekday }) => weekday === index + 1);
        const state = [works ? '' : 'off', index + 1 === today ? 'today' : ''].join(' ').trim();
        return el('li', { className: state, title: works ? 'Works' : 'Day off' }, day);
      }),
    ),
    el('p', {}, master.schedule.length > 0 ? `${master.schedule[0].start}-${master.schedule[0].end} on working days` : 'No working days'),
    canBook ? el('div', {}, el('a', { className: 'button', href: `/book?master=${master.id}` }, `Book ${master.name.split(' ')[0]}`)) : null,
  );
}

async function showNextFree(masters, service) {
  const rows = await Promise.all(
    masters.map(async (master) => {
      const free = await nextFree(master, service.id);
      if (!free) return null;
      const query = new URLSearchParams({ service: service.id, master: master.id, ...free });
      return el(
        'li',
        {},
        el(
          'a',
          { href: `/book?${query}` },
          el('span', {}, master.name),
          el('b', {}, `${relativeDay(free.date)}, ${free.time}`),
        ),
      );
    }),
  );
  const found = rows.filter(Boolean);
  $('#next-free-title').textContent = `Next free times for ${service.name.toLowerCase()}`;
  $('#next-free').replaceChildren(
    ...(found.length > 0
      ? found
      : [el('li', {}, el('span', { className: 'wait' }, 'No free chairs in the next two weeks'))]),
  );
}

function hideNextFree() {
  $('#next-free').hidden = true;
  $('#next-free-title').hidden = true;
}

try {
  const user = await initPage();
  const canBook = user?.role !== 'admin';
  const [services, masters] = await Promise.all([api('GET', '/services'), api('GET', '/masters')]);
  const visible = services.filter((service) => service.isActive);

  $('.hero .button').hidden = !canBook;
  if (!canBook || visible.length === 0) hideNextFree();
  $('#services').append(...visible.map((service) => serviceRow(service, canBook)));
  $('#masters').append(...masters.map((master) => masterCard(master, canBook)));
  if (canBook && visible.length > 0) await showNextFree(masters, visible[0]);
} catch (error) {
  hideNextFree();
  showMessage($('#message'), error.message);
}
