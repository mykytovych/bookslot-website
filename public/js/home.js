import { $, api, el, formatPrice, initPage, showMessage } from './common.js';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

try {
  await initPage();
  const [services, masters] = await Promise.all([api('GET', '/services'), api('GET', '/masters')]);

  $('#services').append(
    ...services
      .filter((service) => service.isActive)
      .map((service) =>
        el(
          'article',
          { className: 'card' },
          el('h3', {}, service.name),
          el('p', { className: 'muted' }, service.description),
          el('p', { className: 'price' }, `${formatPrice(service.price)}, ${service.durationMin} min`),
        ),
      ),
  );

  $('#masters').append(
    ...masters.map((master) =>
      el(
        'article',
        { className: 'card' },
        el('h3', {}, master.name),
        el('p', { className: 'muted' }, master.bio),
        el(
          'ul',
          { className: 'hours' },
          ...days.map((day, index) => {
            const hours = master.schedule.find((h) => h.weekday === index + 1);
            return el(
              'li',
              { className: hours ? '' : 'muted' },
              el('span', {}, day),
              el('span', {}, hours ? `${hours.start}-${hours.end}` : 'day off'),
            );
          }),
        ),
      ),
    ),
  );
} catch (error) {
  showMessage($('#message'), error.message);
}
