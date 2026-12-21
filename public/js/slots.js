import { api, el } from './common.js';

/** Buttons with free times. `onPick` receives the chosen time, or null after a reload. */
export function slotPicker(container, hint, onPick) {
  let lastRequest = 0;

  return async function load(url) {
    const request = ++lastRequest;
    onPick(null);
    container.replaceChildren();
    hint.textContent = url ? 'Loading...' : 'Choose a service, a master and a date';
    if (!url) return;

    let slots = [];
    let text = '';
    try {
      ({ slots } = await api('GET', url));
      if (slots.length === 0) text = 'No free time on this day. Try another date or master.';
    } catch (error) {
      text = error.message;
    }
    if (request !== lastRequest) return; // A newer choice has already been made

    hint.textContent = text;
    container.replaceChildren(
      ...slots.map((time) => {
        const button = el('button', { type: 'button', 'aria-pressed': 'false' }, time);
        button.addEventListener('click', () => {
          for (const other of container.children) {
            other.setAttribute('aria-pressed', String(other === button));
          }
          onPick(time);
        });
        return button;
      }),
    );
  };
}
