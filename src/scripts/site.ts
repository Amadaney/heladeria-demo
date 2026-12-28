// Navegador: el ascensor. Cada clic cambia un piso del helado y pinta su pared.
// También pone el contenido más nuevo, maneja el pedido y la vista previa del panel.
import { ui } from '../i18n/ui';
import { MAX_QTY, coneOf, fit, isFake, keyOf, lines, orderText, setQty, sum, title, waUrl, type Cart } from '../lib/cart';
import { ROOF, firstCone, regions, tower, type Ctx, type RegionName } from '../lib/render';
import { MAX_FLOORS, MAX_TOPPINGS, clean, flavorOf, money, repair, servable, tr } from '../lib/rules';
import { onDemoPublish, readPublished } from '../lib/store';
import type { Cone, Content, Lang } from '../lib/types';

const $ = <T extends HTMLElement = HTMLElement>(s: string, from: ParentNode = document) => from.querySelector<T>(s)!;
const $$ = <T extends HTMLElement = HTMLElement>(s: string, from: ParentNode = document) => [...from.querySelectorAll<T>(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const start = JSON.parse($('#site-data').textContent!) as { content: Content; lang: Lang; now: string };
const { lang } = start;
const t = ui[lang];
const factory = start.content;
let content = factory;
/** true dentro del panel: muestra el borrador y no abre WhatsApp. */
const preview = window.parent !== window && new URLSearchParams(location.search).has('vista-previa');

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // modo privado
  }
};
const save = (key: string, value: string) => {
  if (preview) return;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* sigue en memoria */
  }
};

// ---------- Contenido ----------

const CONE_KEY = 'tres-pisos:helado';
let cone: Cone = firstCone(factory);
/** null = la persona todavía no toca nada y la web muestra la combinación de la casa. */
let touched = false;
let sel = cone.flavors.length;
const ctx = (now = new Date()): Ctx => ({ content, lang, now, cone, sel });

const drawn = new Map<string, string>();
for (const el of $$('[data-region]')) {
  const name = el.dataset.region as RegionName;
  drawn.set(name, regions[name]({ content: factory, lang, now: new Date(start.now) }));
}

/** Vuelve a dibujar solo las partes que cambiaron. */
function paint() {
  const c = ctx();
  for (const el of $$('[data-region]')) {
    const name = el.dataset.region as RegionName;
    const html = regions[name](c);
    if (html === drawn.get(name)) continue;
    el.innerHTML = html;
    drawn.set(name, html);
  }
  $<HTMLButtonElement>('[data-add]').disabled = !servable(cone, content);
  document.title = `${content.business.name} · ${t.metaTitle}`;
}
function paintAll() {
  cone = touched ? repair(cone, content) : firstCone(content);
  if (sel !== ROOF) sel = Math.min(sel, Math.min(MAX_FLOORS, cone.flavors.length + 1));
  paint();
  paintCart();
}

async function refresh() {
  try {
    content = (await readPublished())?.content ?? factory;
  } catch {
    /* sin internet o base caída: queda lo último que se construyó */
  }
  paintAll();
}

// ---------- El helado ----------

const say = (text: string) => ($('[data-status]').textContent = text);
const ease = 'cubic-bezier(.2, .8, .3, 1)';
const step = () => $('.tower__bola')?.offsetHeight / 1.35 || 100;

/** Cambia el helado y mueve solo lo que cambió: la bola nueva cae, las de arriba bajan, la pared se pinta. */
function setCone(next: Cone, nextSel = sel) {
  $('#arma').classList.add('is-in'); // la entrada de la página no se repite
  const old = cone;
  const walls = new Map($$('[data-band]').map((el) => [el.dataset.band, el.style.getPropertyValue('--wall')]));
  cone = next;
  sel = nextSel;
  touched = true;
  save(CONE_KEY, keyOf(cone));
  paint();
  resetAdd();
  const removed = next.flavors.length < old.flavors.length;
  $$('[data-band]').forEach((el) => {
    const before = walls.get(el.dataset.band);
    if (!before || before === el.style.getPropertyValue('--wall')) return;
    if (calm.matches) el.animate([{ opacity: 0.4 }, { opacity: 1 }], 150);
    else {
      const paintLayer = document.createElement('i');
      paintLayer.className = 'band__old';
      paintLayer.style.background = before;
      el.prepend(paintLayer);
      paintLayer.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }], { duration: 420, easing: ease, fill: 'forwards' }).finished.then(() => paintLayer.remove(), () => {});
    }
  });
  $$('.fachada .tower__bola').forEach((el, i) => {
    if (next.flavors[i] === old.flavors[i]) return;
    if (calm.matches) el.animate([{ opacity: 0 }, { opacity: 1 }], 150);
    else if (removed) el.animate([{ translate: `0 ${-step()}px` }, { translate: '0' }], { duration: 300, easing: 'cubic-bezier(.5, 0, .7, 1.2)' });
    else {
      el.animate([{ translate: `0 ${-step() * 0.9}px`, opacity: 0 }, { opacity: 1, offset: 0.35 }, { translate: '0', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.45, 0, .8, .6)' });
      // Se aplasta al caer y vuelve a su forma.
      el.firstElementChild!.animate([{ scale: '1' }, { scale: '1.05 .93' }, { scale: '.99 1.02' }, { scale: '1' }], { duration: 340, delay: 280, easing: 'ease-out' });
    }
  });
  $$('.fachada .tower__top').forEach((el) => {
    if (old.toppings.includes(el.dataset.top!) && old.flavors.length === next.flavors.length) return;
    el.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ translate: `0 ${-step() * 0.5}px`, opacity: 0 }, { translate: '0', opacity: 1 }], { duration: calm.matches ? 150 : 280, easing: ease });
  });
  if (next.base !== old.base) $('.fachada .tower__base')?.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ translate: '0 30%', opacity: 0 }, { translate: '0', opacity: 1 }], { duration: calm.matches ? 150 : 280, easing: ease });
}

function pick(kind: string, id: string) {
  if (kind === 'base') setCone({ ...cone, base: id }, cone.flavors.length ? 0 : 1);
  else if (kind === 'top') setCone({ ...cone, toppings: cone.toppings.includes(id) ? cone.toppings.filter((x) => x !== id) : [...cone.toppings, id].slice(0, MAX_TOPPINGS) });
  else {
    const flavors = [...cone.flavors];
    const fresh = sel > flavors.length;
    flavors[sel - 1] = id;
    const at = sel;
    // Un piso nuevo hace subir el ascensor al siguiente; cambiar uno se queda ahí.
    setCone({ ...cone, flavors }, fresh ? sel + 1 : sel);
    say(`${t.floor} ${at}: ${tr(flavorOf(content, id)!.name, lang)}`);
  }
  // Al volver a dibujar, el foco sigue en la opción o pasa al ascensor.
  const again = $$<HTMLButtonElement>('[data-pick]').find((b) => b.dataset.id === id && b.dataset.pick === kind && b.getAttribute('aria-pressed') === 'true');
  (again ?? $(`.lift [data-floor="${sel}"]`)).focus({ preventScroll: true });
}

/** Desde la lista de sabores: al primer piso libre o, si está lleno, al piso elegido. */
function put(id: string) {
  const n = cone.flavors.length;
  const at = n < MAX_FLOORS ? n + 1 : sel >= 1 && sel <= MAX_FLOORS ? sel : MAX_FLOORS;
  const flavors = [...cone.flavors];
  flavors[at - 1] = id;
  toBuilder();
  setCone({ ...cone, flavors }, at);
  say(`${tr(flavorOf(content, id)!.name, lang)} ${t.putOn} ${at}.`);
}
const toBuilder = () => {
  $(innerWidth < 1024 ? '.fachada' : '#arma').scrollIntoView();
  $('.lift').focus({ preventScroll: true });
};

// ---------- Pedido ----------

const KEY = 'tres-pisos:pedido';
const dialog = $<HTMLDialogElement>('[data-cart]');
const form = $<HTMLFormElement>('[data-cart-form]');
const nameInput = form.elements.namedItem('name') as unknown as HTMLInputElement;
const nameError = $('[data-name-error]');
const addressInput = form.elements.namedItem('address') as unknown as HTMLInputElement;
const addressError = $('[data-address-error]');
const undoBox = $('[data-undo]');
/** El pedido como estaba antes de quitar algo, por si fue sin querer. */
let beforeRemove: Cart | null = null;
const msg = $('[data-msg]');
let cart: Cart = {};
try {
  const old: unknown = JSON.parse(read(KEY) ?? '{}');
  if (old && typeof old === 'object' && !Array.isArray(old)) cart = old as Cart;
} catch {
  /* dato dañado: empieza vacío */
}

function paintCart() {
  const { kept, gone } = fit(cart, content, lang);
  if (gone.length) {
    $('[data-gone]').textContent = `${t.gone} ${gone.join(', ')}.`;
    $('[data-gone]').hidden = false;
  }
  cart = kept;
  save(KEY, JSON.stringify(cart));
  const list = lines(cart, content, lang, new Date());
  const count = sum(list, 'qty');
  const total = money(sum(list, 'total'));
  const saved = sum(list, 'saved');
  $$('[data-count]').forEach((el) => (el.textContent = String(count)));
  $('[data-total]').textContent = $('[data-total-bar]').textContent = total;
  $('[data-saved-row]').hidden = !saved;
  $('[data-saved]').textContent = money(saved);
  $('[data-phonebar]').hidden = !count;
  document.documentElement.classList.toggle('has-bar', count > 0);
  $('[data-cart-empty]').hidden = count > 0;
  form.hidden = !count;
  msg.hidden = true;
  $('[data-cart-lines]').replaceChildren(
    ...list.map((l) => {
      const li = document.createElement('li');
      li.dataset.key = l.key;
      li.innerHTML = `<span class="cart__img" aria-hidden="true">${tower(l.cone, content)}</span><div><strong></strong><span class="cart__what"></span><span class="cart__price"></span>
        <div class="qty" role="group"><button type="button" data-step="-1">−</button><output></output><button type="button" data-step="1">+</button></div></div>
        <button type="button" class="link" data-rm>${t.remove}</button>`;
      const what = [l.flavors.join(', '), l.toppings.join(` ${t.and} `).toLowerCase()].filter(Boolean).join(` ${t.with} `);
      const label = `${l.title}, ${what}`;
      $('strong', li).textContent = l.title;
      $('.cart__what', li).textContent = what;
      $('.cart__price', li).textContent = money(l.total);
      $('output', li).textContent = String(l.qty);
      $('.qty', li).setAttribute('aria-label', `${t.qty}: ${label}`);
      $('[data-step="-1"]', li).setAttribute('aria-label', `${t.less} ${label}`);
      const more = $<HTMLButtonElement>('[data-step="1"]', li);
      more.setAttribute('aria-label', `${t.more} ${label}`);
      more.disabled = l.qty >= MAX_QTY;
      $('[data-rm]', li).setAttribute('aria-label', `${t.removeLabel} ${label}`);
      return li;
    }),
  );
}

$('[data-cart-lines]').addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest('button');
  const key = button?.closest('li')?.dataset.key;
  if (!button || !key) return;
  const step = button.dataset.step;
  const before = cart;
  const label = $('strong', button.closest('li')!).textContent!;
  cart = setQty(cart, key, step ? (cart[key] ?? 0) + Number(step) : 0);
  paintCart();
  undoBox.hidden = key in cart;
  if (!undoBox.hidden) {
    beforeRemove = before;
    $('span', undoBox).textContent = t.undoText.replace('{name}', () => label);
    $('button', undoBox).focus();
    return;
  }
  // Al volver a dibujar la lista, el foco vuelve al mismo lugar.
  const line = $$('[data-cart-lines] li').find((li) => li.dataset.key === key);
  const again = line && ($$<HTMLButtonElement>('[data-step]', line).find((b) => b.dataset.step === step && !b.disabled) ?? $('[data-step="-1"]', line));
  (again ?? $('[data-cart-close]')).focus();
});
$('button', undoBox).addEventListener('click', () => {
  if (beforeRemove) cart = beforeRemove;
  undoBox.hidden = true;
  paintCart();
  $('[data-cart-lines] button').focus();
});

const needed = [[nameInput, nameError], [addressInput, addressError]] as const;
for (const [input, error] of needed) {
  input.addEventListener('input', () => {
    error.hidden = true;
    input.removeAttribute('aria-invalid');
  });
}
const wantsHome = () => new FormData(form).get('delivery') === 'home';
form.addEventListener('change', () => ($('[data-address]').hidden = !wantsHome()));
/** Marca lo que falta y lleva al primer cuadro vacío. */
function complete() {
  const empty = needed.filter(([input]) => !input.value.trim() && (input !== addressInput || wantsHome()));
  for (const [input, error] of empty) {
    error.hidden = false;
    input.setAttribute('aria-invalid', 'true');
  }
  empty[0]?.[0].focus();
  return !empty.length;
}

/** Con número real abre WhatsApp. Con el de ejemplo, muestra el mensaje que llegaría. */
function sendText(text: string) {
  if (preview) return;
  const url = waUrl(content.business.whatsapp, text);
  if (!isFake(content.business.whatsapp)) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  $('[data-msg-text]').textContent = text;
  $<HTMLAnchorElement>('[data-msg-open]').href = url;
  form.hidden = $('[data-cart-empty]').hidden = true;
  msg.hidden = false;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('[data-msg-title]').focus();
}
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!complete()) return;
  const name = nameInput.value.trim();
  const f = new FormData(form);
  sendText(orderText(lines(cart, content, lang, new Date()), content, lang, { name, home: wantsHome(), address: addressInput.value.trim(), note: String(f.get('note') ?? '').trim() }));
});
dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
dialog.addEventListener('close', () => {
  $('[data-gone]').hidden = undoBox.hidden = true;
  paintCart();
});

// ---------- Clics (sirven también para lo que se dibuja después) ----------

const menu = $('[data-menu]');
const setMenu = (open: boolean) => {
  menu.setAttribute('aria-expanded', String(open));
  $('#menu').classList.toggle('is-open', open);
};
document.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));

let addTimer = 0;
/** El botón vuelve a decir "Agregar": al pasar el rato o apenas cambia el helado. */
function resetAdd() {
  clearTimeout(addTimer);
  const el = $('[data-add]');
  el.textContent = t.addCone;
  el.classList.remove('is-added');
}
function addCone(el: HTMLElement) {
  if (!servable(cone, content)) return;
  const key = keyOf(cone);
  cart = setQty(cart, key, (cart[key] ?? 0) + 1);
  paintCart();
  say(`${t.added}: ${title(cone, content, lang)}`);
  el.textContent = t.added;
  el.classList.add('is-added');
  if (!calm.matches) $$('.bag__n').forEach((n) => n.animate({ scale: [1, 1.4, 1] }, 320));
  clearTimeout(addTimer);
  addTimer = window.setTimeout(resetAdd, 1300);
}

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('a, button');
  if (!el) return;
  const d = el.dataset;
  if (d.floor) {
    $('#arma').classList.add('is-in');
    sel = Number(d.floor);
    const place = el.closest('.lift') ? '.lift' : '.band';
    paint();
    $(`${place} [data-floor="${sel}"]`)?.focus({ preventScroll: true });
  }
  if (d.pick) pick(d.pick, d.id!);
  if (d.remove) {
    setCone({ ...cone, flavors: cone.flavors.filter((_, i) => i !== sel - 1) });
    $(`.lift [data-floor="${sel}"]`).focus({ preventScroll: true });
  }
  if ('restart' in d) {
    setCone({ base: cone.base, flavors: [], toppings: [] }, 1);
    $('.lift [data-floor="1"]').focus({ preventScroll: true });
  }
  if (d.put) put(d.put);
  if (d.combo) {
    const x = content.combos.find((c) => c.id === d.combo);
    if (x) {
      toBuilder();
      setCone({ base: x.base, flavors: [...x.flavors], toppings: [...x.toppings] }, x.flavors.length);
      say(`${t.yours} ${tr(x.name, lang)}`);
    }
  }
  if ('add' in d) addCone(el);
  if ('write' in d) sendText(t.helloShort.replace('{name}', () => content.business.name));
  if ('msgBack' in d) paintCart();
  if ('cartOpen' in d) dialog.showModal();
  if ('cartClose' in d) dialog.close();
  if ('toShop' in d) toBuilder();
  if ('menu' in d) setMenu(el.getAttribute('aria-expanded') !== 'true');
  else if (el.closest('#menu')) setMenu(false);
  if (preview && el instanceof HTMLAnchorElement && !el.getAttribute('href')?.startsWith('#')) e.preventDefault();
});

// ---------- Arranque ----------

const kept = preview ? null : read(CONE_KEY);
if (kept) {
  cone = coneOf(kept);
  touched = true;
  sel = Math.max(1, cone.flavors.length);
}
if (preview) {
  document.documentElement.classList.add('is-preview');
  paintAll();
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== window.parent || e.data?.type !== 'tres:content') return;
    content = clean(e.data.content);
    paintAll();
    // scrollTo y no scrollIntoView: el segundo también movería el panel que contiene el marco.
    const place = e.data.go && document.getElementById(e.data.go);
    if (place) window.scrollTo(0, place.getBoundingClientRect().top + window.scrollY - 76);
  });
  window.parent.postMessage({ type: 'tres:ready' }, location.origin);
} else {
  paintAll();
  void refresh();
  onDemoPublish(refresh);
}
