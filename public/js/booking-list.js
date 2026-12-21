import { api, el, showMessage } from './common.js';
import { bookingRow } from './booking-card.js';

const statuses = ['created', 'confirmed', 'completed', 'cancelled'];

function select(name, label, options) {
  return el(
    'label',
    {},
    `${label} `,
    el(
      'select',
      { name },
      el('option', { value: '' }, 'All'),
      ...options.map(({ id, name: text }) => el('option', { value: id }, text)),
    ),
  );
}

/**
 * Draws the filters, the bookings and the pager inside `container` and keeps them up to date.
 * `onChange` is called after a booking was changed. Returns a function that reloads the list.
 */
export async function bookingList(container, message, { isAdmin, onChange }) {
  const [services, masters] = await Promise.all([api('GET', '/services'), api('GET', '/masters')]);

  const filters = el(
    'form',
    { className: 'panel', id: 'filters' },
    el(
      'div',
      { className: 'row' },
      el(
        'label',
        {},
        'Search ',
        el('input', {
          name: 'search',
          type: 'search',
          maxLength: 100,
          placeholder: isAdmin ? 'Client, contacts, master, service' : 'Master or service',
        }),
      ),
      select('status', 'Status', statuses.map((status) => ({ id: status, name: status }))),
      select('masterId', 'Master', masters),
      select('serviceId', 'Service', services),
      el('label', {}, 'From ', el('input', { name: 'dateFrom', type: 'date' })),
      el('label', {}, 'To ', el('input', { name: 'dateTo', type: 'date' })),
    ),
    el(
      'div',
      { className: 'actions' },
      el('button', {}, 'Apply'),
      el('button', { type: 'reset', className: 'secondary' }, 'Reset'),
    ),
  );
  const list = el('div', { className: 'booking-list', id: 'bookings' });
  const pager = el('div', { className: 'pager', id: 'pager' });
  container.replaceChildren(
    el(
      'details',
      { className: 'filters', open: isAdmin },
      el('summary', {}, 'Search and filters'),
      filters,
    ),
    list,
    pager,
  );

  let page = 1;

  const pageButton = (label, target, disabled) => {
    const button = el('button', { className: 'secondary', disabled }, label);
    button.addEventListener('click', () => show(target));
    return button;
  };

  async function load() {
    const query = new URLSearchParams({ page });
    for (const [name, value] of new FormData(filters)) {
      if (value.trim()) query.set(name, value.trim());
    }
    const result = await api('GET', `/bookings?${query}`);
    if (result.items.length === 0 && page > 1 && result.totalPages > 0) {
      page = result.totalPages; // The last booking of this page has just left the list
      return load();
    }
    list.replaceChildren(
      ...result.items.map((booking) => bookingRow(booking, { isAdmin, message, onDone })),
    );
    if (result.total === 0) list.append(el('p', {}, 'No bookings found'));
    pager.replaceChildren(
      pageButton('Previous', page - 1, page <= 1),
      el('span', {}, `Page ${page} of ${Math.max(result.totalPages, 1)}, ${result.total} total`),
      pageButton('Next', page + 1, page >= result.totalPages),
    );
  }

  async function show(target) {
    page = target;
    showMessage(message, '');
    try {
      await load();
    } catch (error) {
      const reasons = error.details.map((d) => `${d.field} ${d.message}`).join('; ');
      showMessage(message, reasons ? `${error.message}: ${reasons}` : error.message);
    }
  }

  async function onDone(text) {
    await show(page);
    onChange?.();
    if (!message.textContent) showMessage(message, text, 'success');
  }

  filters.addEventListener('submit', (event) => {
    event.preventDefault();
    show(1);
  });
  // The fields are cleared right after this event
  filters.addEventListener('reset', () => setTimeout(() => show(1)));

  await load();
  return () => show(page);
}
