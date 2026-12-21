import { $, api, el, initPage, showMessage } from './common.js';
import { bookingCard } from './booking-card.js';

await initPage({ role: 'client' });

const message = $('#message');

async function load() {
  const { items } = await api('GET', '/bookings');
  $('#bookings').replaceChildren(
    ...items.map((booking) => bookingCard(booking, { isAdmin: false, onDone })),
  );
  if (items.length === 0) {
    $('#bookings').append(
      el('p', {}, 'You have no bookings yet. ', el('a', { href: '/book' }, 'Book a visit')),
    );
  }
}

async function onDone(text) {
  await load();
  showMessage(message, text, 'success');
}

if (new URLSearchParams(location.search).has('booked')) {
  showMessage(message, 'Your visit is booked', 'success');
  history.replaceState(null, '', '/bookings');
}
await load().catch((error) => showMessage(message, error.message));
