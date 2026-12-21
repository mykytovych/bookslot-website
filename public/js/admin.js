import {
  $, api, clearErrors, el, formatPrice, initPage, onSubmit, showMessage,
} from './common.js';
import { bookingCard } from './booking-card.js';

await initPage({ role: 'admin' });

const message = $('#message');
const tabs = [...document.querySelectorAll('[role="tab"]')];

for (const tab of tabs) {
  tab.addEventListener('click', () => {
    showMessage(message, '');
    for (const other of tabs) {
      other.setAttribute('aria-selected', String(other === tab));
      $(`#${other.getAttribute('aria-controls')}`).hidden = other !== tab;
    }
  });
}

for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}

// Bookings

async function loadBookings() {
  const { items } = await api('GET', '/bookings');
  $('#bookings').replaceChildren(
    ...items.map((booking) => bookingCard(booking, { isAdmin: true, onDone: onBookingDone })),
  );
  if (items.length === 0) $('#bookings').append(el('p', {}, 'No bookings found'));
}

async function onBookingDone(text) {
  await loadBookings();
  showMessage(message, text, 'success');
}

// Services

const serviceForm = $('#service-form');
const serviceDialog = $('#service-dialog');
let editedService = null;

function openService(service) {
  editedService = service;
  serviceForm.reset();
  clearErrors(serviceForm, $('#service-message'));
  $('#service-dialog-title').textContent = service ? 'Edit service' : 'New service';
  if (service) {
    for (const name of ['name', 'description', 'durationMin', 'price']) {
      serviceForm.elements[name].value = service[name];
    }
  }
  serviceDialog.showModal();
}

async function loadServices() {
  const services = await api('GET', '/services');
  $('#services').replaceChildren(
    ...services.map((service) => {
      const edit = el('button', { className: 'secondary' }, 'Edit');
      edit.addEventListener('click', () => openService(service));
      const toggle = el(
        'button',
        { className: service.isActive ? 'danger' : 'secondary' },
        service.isActive ? 'Hide' : 'Show',
      );
      toggle.addEventListener('click', async () => {
        try {
          if (service.isActive) await api('DELETE', `/services/${service.id}`);
          else await api('PATCH', `/services/${service.id}`, { isActive: true });
          await loadServices();
        } catch (error) {
          showMessage(message, error.message);
        }
      });
      return el(
        'article',
        { className: 'card' },
        el('h3', {}, service.name),
        el('p', { className: 'muted' }, service.description),
        el('p', { className: 'price' }, `${formatPrice(service.price)}, ${service.durationMin} min`),
        service.isActive ? null : el('p', { className: 'muted' }, 'Hidden from clients'),
        el('div', { className: 'actions' }, edit, toggle),
      );
    }),
  );
}

// An empty field is sent as null, so the server rejects it instead of keeping the old value
const toNumber = (value) => (value === '' ? null : Number(value));

$('#add-service').addEventListener('click', () => openService(null));
onSubmit(serviceForm, $('#service-message'), async (data) => {
  const body = {
    name: data.get('name'),
    description: data.get('description'),
    durationMin: toNumber(data.get('durationMin')),
    price: toNumber(data.get('price')),
  };
  if (editedService) await api('PATCH', `/services/${editedService.id}`, body);
  else await api('POST', '/services', body);
  serviceDialog.close();
  await loadServices();
  showMessage(message, 'The service was saved', 'success');
});

await Promise.all([loadBookings(), loadServices()]).catch((error) =>
  showMessage(message, error.message),
);
