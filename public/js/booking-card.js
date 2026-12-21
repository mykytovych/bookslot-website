import { $, api, el, formatDate, formatPrice, shopNow, shopToday, showMessage } from './common.js';
import { slotPicker } from './slots.js';

const field = (label, value) => el('div', {}, el('dt', {}, label), el('dd', {}, value));

function openReschedule(booking, onDone) {
  let time = null;
  const message = el('div', { className: 'message error', role: 'alert' });
  const dateInput = el('input', { type: 'date', min: shopToday(), value: booking.date });
  const slots = el('div', { className: 'slots', role: 'group', 'aria-label': 'Free time' });
  const hint = el('span', { className: 'hint' });
  const save = el('button', { type: 'button', disabled: true }, 'Move');
  const close = el('button', { type: 'button', className: 'secondary' }, 'Close');
  const dialog = el(
    'dialog',
    { 'aria-label': 'Reschedule booking' },
    el('h2', {}, 'Reschedule'),
    el('p', { className: 'muted' }, `${booking.service.name}, ${booking.master.name}`),
    message,
    el(
      'div',
      { className: 'form' },
      el('label', {}, 'New date ', dateInput),
      el('div', { className: 'field' }, 'Free time', slots, hint),
      el('div', { className: 'actions' }, save, close),
    ),
  );

  const load = slotPicker(slots, hint, (picked) => {
    time = picked;
    save.disabled = !time;
  });
  const refresh = () =>
    load(dateInput.value ? `/bookings/${booking.id}/slots?date=${dateInput.value}` : null);

  dateInput.addEventListener('change', refresh);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      await api('POST', `/bookings/${booking.id}/reschedule`, { date: dateInput.value, time });
      dialog.close();
      onDone('The booking was moved');
    } catch (error) {
      showMessage(message, error.message);
      await refresh();
    }
  });

  document.body.append(dialog);
  dialog.showModal();
  refresh();
}

/** One booking. `onDone` is called with a text after every successful change. */
export function bookingCard(booking, { isAdmin, onDone }) {
  const run = async (button, action, text) => {
    button.disabled = true;
    try {
      await action();
      onDone(text);
    } catch (error) {
      button.disabled = false;
      showMessage($('#message'), error.message);
    }
  };

  const actions = el('div', { className: 'actions' });
  const isOpen = ['created', 'confirmed'].includes(booking.status);
  const isAhead = `${booking.date} ${booking.startTime}` > shopNow();

  const nextStatus = { created: 'confirmed', confirmed: isAhead ? null : 'completed' }[booking.status];
  if (isAdmin && nextStatus) {
    const next = el('button', {}, nextStatus === 'confirmed' ? 'Confirm' : 'Complete');
    next.addEventListener('click', () =>
      run(
        next,
        () => api('PATCH', `/bookings/${booking.id}/status`, { status: nextStatus }),
        `The booking is ${nextStatus}`,
      ),
    );
    actions.append(next);
  }

  if (isOpen && isAhead) {
    const move = el('button', { className: 'secondary' }, 'Reschedule');
    move.addEventListener('click', () => openReschedule(booking, onDone));
    const cancel = el('button', { className: 'danger' }, 'Cancel');
    cancel.addEventListener('click', () => {
      if (!confirm(`Cancel booking #${booking.id}?`)) return;
      run(cancel, () => api('POST', `/bookings/${booking.id}/cancel`), 'The booking was cancelled');
    });
    actions.append(move, cancel);
  }

  return el(
    'article',
    { className: 'card booking', id: `booking-${booking.id}` },
    el(
      'header',
      {},
      el('h3', {}, `#${booking.id} ${booking.service.name}`),
      el('span', { className: `status ${booking.status}` }, booking.status),
    ),
    el(
      'dl',
      {},
      field('Date', formatDate(booking.date)),
      field('Time', `${booking.startTime}-${booking.endTime}`),
      field('Master', booking.master.name),
      field(
        'Price',
        booking.promoCode
          ? `${formatPrice(booking.finalPrice)} (${formatPrice(booking.price)}, ${booking.promoCode})`
          : formatPrice(booking.price),
      ),
      isAdmin ? field('Client', booking.client.name) : null,
      isAdmin ? field('Contacts', `${booking.client.phone}, ${booking.client.email}`) : null,
    ),
    actions.children.length > 0 ? actions : null,
  );
}
