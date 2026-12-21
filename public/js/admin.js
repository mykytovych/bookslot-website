import {
  $, api, clearErrors, el, formatDate, formatPrice, initPage, onSubmit, shopToday, showMessage,
} from './common.js';
import { bookingList } from './booking-list.js';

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

const loadBookings = () => bookingList($('#booking-list'), message, { isAdmin: true });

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

// Promo codes

function promoState(promo) {
  if (!promo.isActive) return 'Disabled';
  if (promo.expiresOn < shopToday()) return 'Expired';
  return promo.used >= promo.maxUses ? 'Used up' : 'Active';
}

async function loadPromoCodes() {
  const promoCodes = await api('GET', '/promo-codes');
  $('#promo-codes').replaceChildren(
    ...promoCodes.map((promo) => {
      const disable = el('button', { className: 'danger' }, 'Disable');
      disable.addEventListener('click', async () => {
        if (!confirm(`Disable ${promo.code}? It cannot be enabled again.`)) return;
        try {
          await api('DELETE', `/promo-codes/${promo.id}`);
          await loadPromoCodes();
        } catch (error) {
          showMessage(message, error.message);
        }
      });
      return el(
        'article',
        { className: 'card' },
        el('h3', {}, promo.code),
        el('p', { className: 'price' }, `-${promo.discountPercent}%`),
        el('p', { className: 'muted' }, `Until ${formatDate(promo.expiresOn)}`),
        el('p', { className: 'muted' }, `Used ${promo.used} of ${promo.maxUses}`),
        el('p', {}, promoState(promo)),
        promo.isActive ? disable : null,
      );
    }),
  );
}

// The number of uses changes together with bookings
$('#tab-promo').addEventListener('click', () =>
  loadPromoCodes().catch((error) => showMessage(message, error.message)),
);

onSubmit($('#promo-form'), $('#promo-message'), async (data) => {
  await api('POST', '/promo-codes', {
    code: data.get('code'),
    discountPercent: toNumber(data.get('discountPercent')),
    expiresOn: data.get('expiresOn'),
    maxUses: toNumber(data.get('maxUses')),
  });
  $('#promo-form').reset();
  await loadPromoCodes();
  showMessage(message, 'The promo code was added', 'success');
});

await Promise.all([loadBookings(), loadServices(), loadPromoCodes()]).catch((error) =>
  showMessage(message, error.message),
);
