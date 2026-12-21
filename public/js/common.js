/** Creates an element. Text is always added as text, never as HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

export const $ = (selector) => document.querySelector(selector);

export async function api(method, url, body) {
  const isForm = body instanceof FormData;
  const response = await fetch(`/api${url}`, {
    method,
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : {},
    body: isForm ? body : body && JSON.stringify(body),
  }).catch(() => {
    throw Object.assign(new Error('The server is not available'), { details: [] });
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(data.error.message), {
      status: response.status,
      details: data.error.details ?? [],
    });
  }
  return data;
}

export function showMessage(target, text, type = 'error') {
  target.className = `message ${type}`;
  target.textContent = text;
  if (text) target.scrollIntoView({ block: 'nearest' });
}

export function clearErrors(form, message) {
  showMessage(message, '');
  form.querySelectorAll('.field-error').forEach((node) => node.remove());
  form.querySelectorAll('[aria-invalid]').forEach((node) => node.removeAttribute('aria-invalid'));
}

/** Shows server-side validation next to the fields it belongs to. */
export function showErrors(form, message, error) {
  showMessage(message, error.message);
  for (const { field, message: reason } of error.details) {
    const input = form.elements[field];
    if (!input) {
      showMessage(message, `${error.message}: ${field} ${reason}`);
      continue;
    }
    input.setAttribute('aria-invalid', 'true');
    input.after(el('span', { className: 'field-error' }, reason));
  }
}

export function onSubmit(form, message, action) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors(form, message);
    const button = form.querySelector('button:not([type="button"])');
    button.disabled = true;
    try {
      await action(new FormData(form));
    } catch (error) {
      showErrors(form, message, error);
    } finally {
      button.disabled = false;
    }
  });
}

const shopTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Kyiv',
  dateStyle: 'short',
  timeStyle: 'short',
});
export const shopNow = () => shopTime.format(Date.now());
export const shopToday = () => shopNow().slice(0, 10);

export const formatDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** 1 = Monday ... 7 = Sunday, the same as in the API */
export const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

export function addDays(date, days) {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function relativeDay(date) {
  if (date === shopToday()) return 'Today';
  return date === addDays(shopToday(), 1) ? 'Tomorrow' : formatDate(date);
}

export const formatPrice = (price) => `${price} UAH`;

export function masterPhoto({ id, name }) {
  const photo = el('img', { src: `/img/master-${id}.svg`, alt: name, width: 240, height: 280 });
  photo.addEventListener('error', () => (photo.src = '/avatar.svg'), { once: true });
  return photo;
}

/** Asks in a dialog and resolves to true or false. */
export function confirmAction(question, yes) {
  const accept = el('button', {}, yes);
  const dialog = el(
    'dialog',
    { 'aria-label': question },
    el('h2', {}, question),
    el('div', { className: 'actions' }, accept, el('button', { className: 'secondary' }, 'Go back')),
  );
  document.body.append(dialog);
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener('click', ({ target }) => {
      if (target.tagName === 'BUTTON') dialog.close(target === accept ? 'yes' : '');
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue === 'yes');
    });
  });
}

export const homeOf = (user) => (user.role === 'admin' ? '/admin' : '/bookings');

export const loginUrl = (returnTo) => `/login?next=${encodeURIComponent(returnTo)}`;

/** The page to open after login: the one the user came from, if it belongs to this site. */
export function pageAfterLogin(user) {
  const next = new URLSearchParams(location.search).get('next');
  if (next && URL.canParse(next, location.origin)) {
    const url = new URL(next, location.origin);
    if (url.origin === location.origin) return url.href;
  }
  return homeOf(user);
}

/**
 * Draws the header and returns the current user, or null for a guest.
 * `role` closes the page for the other role, `guests` lets people in without login.
 */
export async function initPage({ role, guests = false, needsUser = Boolean(role) && !guests } = {}) {
  const user = await api('GET', '/auth/me').catch((error) => {
    if (error.status === 401) return null;
    throw error;
  });

  const links = { '/': 'Home' };
  if (user?.role !== 'admin') links['/book'] = 'Book';
  if (user) links[homeOf(user)] = user.role === 'admin' ? 'Admin' : 'My bookings';
  if (user) links['/profile'] = 'Profile';
  else Object.assign(links, { '/login': 'Log in', '/register': 'Sign up' });

  const nav = el('nav', { 'aria-label': 'Main' });
  for (const [href, label] of Object.entries(links)) {
    const link = el('a', { href }, label);
    if (href === location.pathname) link.setAttribute('aria-current', 'page');
    nav.append(link);
  }
  if (user) {
    const logout = el('button', { className: 'link', id: 'logout' }, 'Log out');
    logout.addEventListener('click', async () => {
      await api('POST', '/auth/logout');
      location.href = '/';
    });
    nav.append(logout);
  }
  $('#site-header').replaceChildren(
    el('div', { className: 'bar' }, el('a', { className: 'brand', href: '/' }, 'BookSlot'), nav),
  );

  if ((needsUser && !user) || (role && user && user.role !== role)) {
    location.replace(user ? homeOf(user) : loginUrl(location.pathname + location.search));
    await new Promise(() => {}); // Stop the page script while the browser leaves
  }
  return user;
}
