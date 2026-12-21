import { addDays, api, el, shopToday, weekdayOf } from './common.js';

const partsOfDay = [
  { name: 'Morning', until: '12:00' },
  { name: 'Afternoon', until: '17:00' },
  { name: 'Evening', until: '24:00' },
];

export const worksOn = (master, date) =>
  master.schedule.some(({ weekday }) => weekday === weekdayOf(date));

/** The first day within two weeks when the master has free time, or null. */
export async function nextFree(master, serviceId) {
  for (let days = 0; days < 14; days += 1) {
    const date = addDays(shopToday(), days);
    if (!worksOn(master, date)) continue;
    const { slots } = await api('GET', `/masters/${master.id}/slots?date=${date}&serviceId=${serviceId}`);
    if (slots.length > 0) return { date, time: slots[0] };
  }
  return null;
}

/** Buttons with free times. `onPick` receives the chosen time, or null after a reload. */
export function slotPicker(container, hint, onPick) {
  let lastRequest = 0;

  return async function load(url, wantedTime) {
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

    const buttons = slots.map((time) =>
      el('button', { type: 'button', 'aria-pressed': 'false' }, time),
    );
    const pick = (button) => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      onPick(button.textContent);
    };
    for (const button of buttons) button.addEventListener('click', () => pick(button));

    hint.textContent = text;
    let from = '00:00';
    for (const { name, until } of partsOfDay) {
      const group = buttons.filter(({ textContent: time }) => time >= from && time < until);
      from = until;
      if (group.length === 0) continue;
      container.append(
        el('div', { className: 'slot-group' }, el('span', {}, name), el('div', {}, ...group)),
      );
    }

    const wanted = buttons.find((button) => button.textContent === wantedTime);
    if (wanted) pick(wanted);
  };
}
