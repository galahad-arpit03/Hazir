/* Hazir website. No build step, no trackers. */

/* CONTACT FORM: paste the Web3Forms access key between the quotes. */
const WEB3FORMS_KEY = '9bf3400b-f455-4e05-b7b4-d2e9e9f10606';

document.documentElement.classList.add('js');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Menu ---------- */
const nav = $('.nav');
const menu = $('.nav__btn');
const setMenu = (open) => {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
};
menu?.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
$$('.nav nav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', (e) => e.key === 'Escape' && nav.classList.contains('open') && (setMenu(false), menu.focus()));

/* ---------- The hostel at night: 125 students, one window each ---------- */
const bldg = $('.bldg');
if (bldg) {
  const T = (h, m = 0) => h * 60 + m;
  const CURFEW = T(21, 30);

  let seed = 11;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

  // Each student: when they reach the campus and the hostel. At curfew this gives 108, 4, 3, 6 and 4.
  const people = [];
  for (let i = 0; i < 108; i++) {
    const home = i < 26 ? 0 : T(17) + Math.pow(rand(), 0.8) * 268;
    people.push({ home, campus: home - 10 - rand() * 90 });
  }
  for (const home of [T(21, 35), T(21, 40), T(21, 40), T(21, 55)]) people.push({ home, campus: T(20, 30) });
  for (const campus of [T(21, 45), T(21, 55), Infinity]) people.push({ home: campus + 5, campus });
  for (let i = 0; i < 6; i++) people.push({ leave: true });
  for (const lost of [T(17), T(18, 20), T(19, 45), T(20, 50)]) people.push({ home: 0, campus: 0, lost });
  for (let i = people.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [people[i], people[j]] = [people[j], people[i]];
  }
  const stateAt = (p, t) => (p.leave ? 'leave' : p.lost <= t ? 'unsure' : p.home <= t ? 'hostel' : p.campus <= t ? 'campus' : 'out');

  const face = $('.bldg__face');
  const cells = [];
  for (let f = 0; f < 5; f++) {
    const floor = document.createElement('div');
    floor.className = 'floor';
    for (let c = 0; c < 25; c++) {
      const w = document.createElement('i');
      w.className = 'w';
      cells.push(w);
      floor.append(w);
    }
    face.append(floor);
  }

  const slider = $('#time');
  const clock = $('output', bldg);
  const verdict = $('.verdict');
  const say = (t) => `${((Math.floor(t / 60) + 11) % 12) + 1}:${String(t % 60).padStart(2, '0')} pm`;

  const draw = () => {
    const t = Number(slider.value);
    const count = { hostel: 0, campus: 0, out: 0, leave: 0, unsure: 0 };
    people.forEach((p, i) => {
      const s = stateAt(p, t);
      count[s]++;
      if (cells[i].dataset.s !== s) cells[i].dataset.s = s;
    });
    for (const k in count) $(`[data-key=${k}] b`).textContent = count[k];
    clock.textContent = say(t);
    // The sky is light at 5 pm and fully dark by 7:30 pm.
    bldg.closest('.hero').style.setProperty('--sun', Math.max(0, Math.min(1, (T(19.5) - t) / 150)).toFixed(3));
    slider.setAttribute('aria-valuetext', say(t));
    slider.style.setProperty('--p', `${((t - slider.min) / (slider.max - slider.min)) * 100}%`);
    const check = count.campus + count.out + count.unsure;
    verdict.innerHTML = t < CURFEW
      ? `Curfew is at 9:30 pm. ${count.hostel} students are back, and nobody has signed a register.`
      : `Curfew. The warden checks <em>${check} students</em>, not 125.`;
  };

  let playing = 0;
  const stop = () => cancelAnimationFrame(playing);
  slider.addEventListener('input', () => { stop(); draw(); });
  $$('.key').forEach((k) => k.addEventListener('click', () => {
    const on = bldg.dataset.pick !== k.dataset.key;
    if (on) bldg.dataset.pick = k.dataset.key; else delete bldg.dataset.pick;
    $$('.key').forEach((x) => x.setAttribute('aria-pressed', on && x === k));
  }));

  draw();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const from = T(17);
    let start;
    slider.value = from;
    draw();
    const tick = (now) => {
      start ??= now;
      const part = Math.min(1, (now - start) / 5500);
      const t = Math.round((from + (CURFEW - from) * part) / 5) * 5;
      if (t !== Number(slider.value)) { slider.value = t; draw(); }
      if (part < 1) playing = requestAnimationFrame(tick);
    };
    playing = requestAnimationFrame(tick);
  }
}

/* ---------- Student, warden, admin ---------- */
const tabs = $$('[role=tab]');
const show = (tab, focus) => {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    $(`#${t.getAttribute('aria-controls')}`).hidden = !on;
  });
  if (focus) tab.focus();
};
tabs.forEach((t, i) => {
  t.addEventListener('click', () => show(t));
  t.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); show(tabs[(i + step + tabs.length) % tabs.length], true); }
  });
});

/* ---------- Contact form ---------- */
const form = $('form');
if (form) {
  const msg = $('.form__msg', form);
  const send = $('[type=submit]', form);
  const rules = {
    name: (v) => v.trim().length > 1,
    phone: (v) => /^\+?\d{10,13}$/.test(v.replace(/[\s()-]/g, '')),
    email: (v) => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  };
  const check = (input) => {
    const ok = rules[input.name](input.value);
    input.closest('.f').classList.toggle('bad', !ok);
    input.setAttribute('aria-invalid', !ok);
    return ok;
  };
  const inputs = Object.keys(rules).map((n) => form.elements[n]);
  inputs.forEach((i) => {
    i.addEventListener('blur', () => i.value && check(i));
    i.addEventListener('input', () => i.closest('.f').classList.contains('bad') && check(i));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    const wrong = inputs.filter((i) => !check(i));
    if (wrong.length) return wrong[0].focus();
    if (form.elements.botcheck.checked) return;
    if (!WEB3FORMS_KEY) {
      msg.textContent = 'This form is not connected yet, so your message was not sent. Please try again in a few days.';
      return;
    }
    const data = new FormData(form);
    data.delete('botcheck');
    data.set('access_key', WEB3FORMS_KEY);
    if (data.get('email')) data.set('replyto', data.get('email'));
    send.disabled = true;
    send.textContent = 'Sending…';
    try {
      const res = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { Accept: 'application/json' }, body: data });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || `HTTP ${res.status}`);
      form.hidden = true;
      const done = $('.done');
      done.hidden = false;
      done.focus();
    } catch (err) {
      msg.textContent = 'Your message was not sent. Check your internet and press Send again. What you typed is still here.';
      console.error('Contact form:', err);
    } finally {
      send.disabled = false;
      send.textContent = 'Send';
    }
  });
}
