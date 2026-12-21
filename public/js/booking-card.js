import {
  api, confirmAction, el, formatDate, formatPrice, shopNow, shopToday, showMessage, weekDays, weekdayOf,
} from './common.js';
import { slotPicker } from './slots.js';

export const isOpen = (booking) => ['created', 'confirmed'].includes(booking.status);
export const isAhead = (booking) => `${booking.date} ${booking.startTime}` > shopNow();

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
    el(
      'p',
      { className: 'muted' },
      `${booking.service.name}, ${booking.master.name}. Now: ${formatDate(booking.date)}, ${booking.startTime}`,
    ),
    message,
    el(
      'div',
      { className: 'form' },
      el('label', {}, 'New date ', dateInput),
      slots,
      hint,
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

/** Buttons allowed for this booking, or null. `onDone` gets a text after every change. */
export function bookingActions(booking, { isAdmin, message, onDone }) {
  const actions = el('div', { className: 'actions' });

  const add = (label, className, action, text) => {
    const button = el('button', { className }, label);
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        if (await action()) onDone(text);
      } catch (error) {
        showMessage(message, error.message);
      }
      button.disabled = false;
    });
    actions.append(button);
  };

  const ahead = isAhead(booking);
  const nextStatus = { created: 'confirmed', confirmed: ahead ? null : 'completed' }[booking.status];
  if (isAdmin && nextStatus) {
    add(
      nextStatus === 'confirmed' ? 'Confirm' : 'Complete',
      '',
      async () => {
        await api('PATCH', `/bookings/${booking.id}/status`, { status: nextStatus });
        return true;
      },
      `The booking is ${nextStatus}`,
    );
  }
  if (isOpen(booking) && ahead) {
    const move = el('button', { className: 'secondary' }, 'Reschedule');
    move.addEventListener('click', () => openReschedule(booking, onDone));
    actions.append(move);
    add(
      'Cancel',
      'danger',
      async () => {
        const question = `Cancel ${booking.service.name} on ${formatDate(booking.date)}, ${booking.startTime}?`;
        if (!(await confirmAction(question, 'Cancel the visit'))) return false;
        await api('POST', `/bookings/${booking.id}/cancel`);
        return true;
      },
      'The booking was cancelled',
    );
  }
  if (!isAdmin && !isOpen(booking)) {
    const query = new URLSearchParams({ service: booking.service.id, master: booking.master.id });
    actions.append(el('a', { className: 'button secondary', href: `/book?${query}` }, 'Book again'));
  }
  return actions.children.length > 0 ? actions : null;
}

export function bookingRow(booking, options) {
  const { date, client } = booking;
  const month = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    month: 'short',
    year: 'numeric',
  });
  return el(
    'article',
    { className: `booking ${isOpen(booking) ? '' : 'closed'}`, id: `booking-${booking.id}` },
    el(
      'div',
      { className: 'date' },
      weekDays[weekdayOf(date) - 1],
      el('b', {}, String(Number(date.slice(8)))),
      month,
    ),
    el(
      'div',
      { className: 'info' },
      el('h3', {}, booking.service.name),
      el('span', {}, `${booking.startTime}-${booking.endTime}, ${booking.master.name}`),
      options.isAdmin ? el('span', {}, `${client.name}, ${client.phone}, ${client.email}`) : null,
      el('span', { className: 'muted' }, `Booking #${booking.id}`),
    ),
    el(
      'div',
      { className: 'side' },
      el('span', { className: 'price' }, formatPrice(booking.finalPrice)),
      booking.promoCode
        ? el('span', { className: 'muted' }, `${booking.promoCode}, was ${formatPrice(booking.price)}`)
        : null,
      el('span', { className: `status ${booking.status}` }, booking.status),
    ),
    bookingActions(booking, options),
  );
}
