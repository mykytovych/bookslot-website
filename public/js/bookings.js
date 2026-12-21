import { $, api, el, initPage, masterPhoto, relativeDay, shopToday, showMessage } from './common.js';
import { bookingActions, isAhead, isOpen } from './booking-card.js';
import { bookingList } from './booking-list.js';

await initPage({ role: 'client' });

const message = $('#message');
let reloadList;

async function showNextVisit() {
  // The latest visits come first, so the nearest one is the last in the list
  const { items } = await api('GET', `/bookings?dateFrom=${shopToday()}&limit=50`);
  const booking = items.findLast((item) => isOpen(item) && isAhead(item));
  if (!booking) {
    $('#next-visit').replaceChildren();
    return;
  }
  const onDone = async (text) => {
    await Promise.all([showNextVisit(), reloadList()]);
    showMessage(message, text, 'success');
  };
  $('#next-visit').replaceChildren(
    el(
      'section',
      { className: 'next-visit', 'aria-label': 'Next visit' },
      masterPhoto(booking.master),
      el(
        'div',
        {},
        el('span', {}, 'Your next visit'),
        el('p', { className: 'sign' }, `${relativeDay(booking.date)}, ${booking.startTime}`),
        el('p', {}, `${booking.service.name} with ${booking.master.name}`),
        bookingActions(booking, { isAdmin: false, message, onDone }),
      ),
    ),
  );
}

try {
  reloadList = await bookingList($('#booking-list'), message, {
    isAdmin: false,
    onChange: showNextVisit,
  });
  await showNextVisit();
} catch (error) {
  showMessage(message, error.message);
}
if (new URLSearchParams(location.search).has('booked')) {
  showMessage(message, 'Your visit is booked', 'success');
  history.replaceState(null, '', '/bookings');
}
