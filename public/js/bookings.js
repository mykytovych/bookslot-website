import { $, initPage, showMessage } from './common.js';
import { bookingList } from './booking-list.js';

await initPage({ role: 'client' });

const message = $('#message');
if (new URLSearchParams(location.search).has('booked')) {
  showMessage(message, 'Your visit is booked', 'success');
  history.replaceState(null, '', '/bookings');
}
await bookingList($('#booking-list'), message, { isAdmin: false }).catch((error) =>
  showMessage(message, error.message),
);
