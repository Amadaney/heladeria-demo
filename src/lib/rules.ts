// Reglas del negocio, sin tocar el HTML: precios con promo, horario, limpieza y revisión del contenido.
import { bitKinds, kinds, type Bi, type Closure, type Combo, type Cone, type Content, type Day, type Extra, type Flavor, type Img, type Lang, type Promo, type Question } from './types';

// ---------- Textos y dinero ----------

/** Si falta la traducción, usa el otro idioma: nunca deja un hueco en la web. */
export const tr = (text: Bi, lang: Lang) => text[lang].trim() || text[lang === 'es' ? 'en' : 'es'].trim();

export const cents = (price: number) => Math.round(price * 100);
export const money = (c: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(c / 100);
export const BIG = 'cambia mucho, revisa el punto';
/** "$1.80 → $2.00". Un salto de 4 veces o más casi siempre es un punto olvidado: se avisa antes de publicar. */
export const priceChange = (a: number, b: number) =>
  `${money(cents(a))} → ${money(cents(b))}${a > 0 && b > 0 && (b >= a * 4 || b <= a / 4) ? ` (${BIG})` : ''}`;

/** Sin tildes ni mayúsculas, para buscar "cafe" y encontrar "Café". */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// ---------- Color de cada piso ----------

export const INK = '#2b1420';
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (c: number[]) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [light(rgb(a)), light(rgb(b))].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
/** El color de la pared: el del sabor, aclarado hasta que el texto oscuro se lea bien (AA). */
export function wallOf(color: string) {
  const c = rgb(color);
  // Los sabores blancos necesitan una pared algo más oscura, o la bola desaparece.
  if (light(c) > 0.8) return '#d9e6e2';
  for (let t = 0.3; ; t += 0.04) {
    const hex = `#${c.map((v) => Math.round(v + (255 - v) * Math.min(t, 1)).toString(16).padStart(2, '0')).join('')}`;
    if (contrast(hex, INK) >= 5.5) return hex;
  }
}

// ---------- El helado ----------

export const MAX_FLOORS = 3;
export const MAX_TOPPINGS = 2;
export const flavorOf = (c: Content, id: string) => c.flavors.find((x) => x.id === id);
export const baseOf = (c: Content, id: string) => c.bases.find((x) => x.id === id);
export const toppingOf = (c: Content, id: string) => c.toppings.find((x) => x.id === id);

/** Lo que hoy no se puede servir de ese helado. */
export const lacking = (cone: Cone, c: Content): (Flavor | Extra)[] => [
  ...c.bases.filter((x) => x.id === cone.base && !x.available),
  ...c.flavors.filter((x) => cone.flavors.includes(x.id) && !x.available),
  ...c.toppings.filter((x) => cone.toppings.includes(x.id) && !x.available),
];
/** Todo existe, hay de uno a tres pisos y no falta nada. */
export const servable = (cone: Cone, c: Content) =>
  !!baseOf(c, cone.base) && cone.flavors.length > 0 && cone.flavors.length <= MAX_FLOORS && cone.toppings.length <= MAX_TOPPINGS &&
  cone.flavors.every((x) => flavorOf(c, x)) && cone.toppings.every((x) => toppingOf(c, x)) && !lacking(cone, c).length;

/** Quita del helado lo que ya no hay. Si falta la base, usa la primera disponible. */
export function repair(cone: Cone, c: Content): Cone {
  const ok = (list: { id: string; available: boolean }[]) => (x: string) => list.some((y) => y.id === x && y.available);
  return {
    base: ok(c.bases)(cone.base) ? cone.base : (c.bases.find((x) => x.available)?.id ?? ''),
    flavors: cone.flavors.filter(ok(c.flavors)).slice(0, MAX_FLOORS),
    toppings: cone.toppings.filter(ok(c.toppings)).slice(0, MAX_TOPPINGS),
  };
}

// ---------- Fecha y hora del negocio ----------

export interface LocalNow {
  date: string; // AAAA-MM-DD
  time: string; // HH:MM
  weekday: number;
}

/** La hora en la zona del negocio, aunque quien visita esté en otro país. */
export function localNow(now: Date, timezone: string): LocalNow {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { date, time: `${parts.hour}:${parts.minute}`, weekday: new Date(`${date}T12:00:00Z`).getUTCDay() };
}

// ---------- Promos ----------

export type PromoState = 'activa' | 'programada' | 'terminada' | 'apagada';

export function promoState(p: Promo, today: string): PromoState {
  if (!p.on) return 'apagada';
  if (today < p.start) return 'programada';
  if (today > p.end) return 'terminada';
  return 'activa';
}

/** Las que están en fecha, aunque hoy no sea su día: se anuncian. */
export const activePromos = (c: Content, now: Date) => {
  const { date } = localNow(now, c.business.timezone);
  return c.promos.filter((p) => promoState(p, date) === 'activa');
};
/** Las que descuentan hoy. */
export const todayPromos = (c: Content, now: Date) => {
  const { weekday } = localNow(now, c.business.timezone);
  return activePromos(c, now).filter((p) => !p.days.length || p.days.includes(weekday));
};

export interface Priced {
  base: number;
  final: number;
  promo: Promo | null;
}

/** Precio en centavos: pisos + base + toppings. Si valen dos promos, gana la mejor; no se suman. */
export function priceOf(cone: Cone, c: Content, now: Date): Priced {
  const n = cone.flavors.length;
  const base = n
    ? cents(c.floors[n - 1] ?? 0) + cents(baseOf(c, cone.base)?.price ?? 0) + cone.toppings.reduce((t, x) => t + cents(toppingOf(c, x)?.price ?? 0), 0)
    : 0;
  let best: Priced = { base, final: base, promo: null };
  for (const promo of todayPromos(c, now)) {
    if (!promo.floors.includes(n)) continue;
    const final = Math.round((base * (100 - promo.percent)) / 100);
    if (final < best.final) best = { base, final, promo };
  }
  return best;
}

// ---------- Horario ----------

export interface OpenState {
  open: boolean;
  /** Si está abierto, a qué hora cierra. Si no, cuándo abre. */
  time: string | null;
  /** Días que faltan para abrir (0 = hoy). */
  inDays: number;
  weekday: number;
  closure: Closure | null;
}

export function openState(c: Content, now: Date): OpenState {
  const { date, time, weekday } = localNow(now, c.business.timezone);
  const day = c.hours[weekday];
  const closure = c.closures.find((x) => x.date === date) ?? null;
  if (day && !day.closed && !closure && time >= day.open && time < day.close) {
    return { open: true, time: day.close, inDays: 0, weekday, closure: null };
  }
  for (let i = 0; i <= 14; i++) {
    const d = new Date(`${date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const w = d.getUTCDay();
    const h = c.hours[w];
    if (!h || h.closed || c.closures.some((x) => x.date === iso)) continue;
    if (i === 0 && time >= h.open) continue; // hoy ya cerró
    return { open: false, time: h.open, inDays: i, weekday: w, closure };
  }
  return { open: false, time: null, inDays: -1, weekday, closure };
}

/** Junta días seguidos con el mismo horario: "Martes a viernes". Empieza en lunes. */
export function groupHours(hours: Day[]) {
  const groups: { from: number; to: number; day: Day }[] = [];
  for (const w of [1, 2, 3, 4, 5, 6, 0]) {
    const day = hours[w];
    const last = groups.at(-1);
    const same = last && last.day.closed === day.closed && (day.closed || (last.day.open === day.open && last.day.close === day.close));
    if (same) last.to = w;
    else groups.push({ from: w, to: w, day });
  }
  return groups;
}

// ---------- Limpieza: lo que llega de la base nunca se usa sin revisar ----------

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown, max: number): Raw[] => (Array.isArray(v) ? v.slice(0, max).map(obj) : []);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const bi = (v: unknown, max: number): Bi => ({ es: str(obj(v).es, max), en: str(obj(v).en, max) });
const id = (v: unknown) => str(v, 60).replace(/[^\w-]/g, '');
const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min);
const isoDate = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(str(v, 10)) ? str(v, 10) : '');
const hour = (v: unknown, fallback: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(str(v, 5)) ? str(v, 5) : fallback);

/** Solo https o rutas propias: corta "javascript:" y similares. */
export const safeUrl = (v: unknown) => (/^https:\/\/[^\s"'<>]+$/i.test(str(v, 500)) ? str(v, 500) : '');
const safeSrc = (v: unknown) => {
  const s = typeof v === 'string' ? v : '';
  if (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;
  return /^\/img\/[\w./-]+$/.test(s) && !s.includes('..') ? s : safeUrl(s);
};
function img(v: unknown): Img | null {
  const src = safeSrc(obj(v).src);
  if (!src) return null;
  const small = safeSrc(obj(v).small);
  return { src, ...(small ? { small } : {}), cutout: obj(v).cutout === true };
}

const color = (v: unknown) => (/^#[0-9a-f]{6}$/i.test(str(v, 7)) ? str(v, 7).toLowerCase() : '#f7f2e6');
const oneOf = <T extends string>(v: unknown, list: readonly T[]) => (list.includes(v as T) ? (v as T) : list[0]);
const ids = (v: unknown, max: number) => (Array.isArray(v) ? v.map(id).filter(Boolean).slice(0, max) : []);
const days = (v: unknown, min: number, max: number) => (Array.isArray(v) ? [...new Set(v.filter((n) => Number.isInteger(n) && n >= min && n <= max) as number[])].sort() : []);
const extras = (v: unknown): Extra[] =>
  arr(v, 30).map((x) => ({ id: id(x.id), name: bi(x.name, 60), price: num(x.price, 0, 999), image: img(x.image), available: x.available !== false })).filter((x) => x.id);
const cone = (v: Raw): Cone => ({ base: id(v.base), flavors: ids(v.flavors, MAX_FLOORS), toppings: ids(v.toppings, MAX_TOPPINGS) });
/** Un helado guardado en el navegador tampoco se usa sin revisar. */
export const cleanCone = (v: unknown) => cone(obj(v));

function timezone(v: unknown) {
  const tz = str(v, 60);
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz || 'x' });
    return tz;
  } catch {
    return 'America/Guayaquil';
  }
}

export function clean(value: unknown): Content {
  const v = obj(value);
  const b = obj(v.business);
  const week = Array.isArray(v.hours) ? v.hours : [];
  const prices = Array.isArray(v.floors) ? v.floors : [];
  return {
    business: {
      name: str(b.name, 60), whatsapp: str(b.whatsapp, 20).replace(/\D/g, ''), address: bi(b.address, 160), mapUrl: safeUrl(b.mapUrl),
      email: str(b.email, 120), instagram: str(b.instagram, 40).replace(/[^\w.]/g, ''), delivery: bi(b.delivery, 160), timezone: timezone(b.timezone),
    },
    notice: { on: obj(v.notice).on === true, text: bi(obj(v.notice).text, 160) },
    hero: { title: bi(obj(v.hero).title, 90), lead: bi(obj(v.hero).lead, 260) },
    story: { title: bi(obj(v.story).title, 90), text: bi(obj(v.story).text, 900) },
    floors: [0, 1, 2].map((i) => num(prices[i], 0, 999)),
    flavors: arr(v.flavors, 60).map((x): Flavor => ({
      id: id(x.id), name: bi(x.name, 40), description: bi(x.description, 160), color: color(x.color), kind: oneOf(x.kind, kinds), bits: oneOf(x.bits, bitKinds), available: x.available !== false,
    })).filter((x) => x.id),
    bases: extras(v.bases),
    toppings: extras(v.toppings),
    combos: arr(v.combos, 12).map((x): Combo => ({ id: id(x.id), name: bi(x.name, 60), ...cone(x) })).filter((x) => x.id),
    promos: arr(v.promos, 30).map((p): Promo => ({
      id: id(p.id), name: bi(p.name, 80), text: bi(p.text, 200), percent: Math.round(num(p.percent, 0, 90)),
      floors: days(p.floors, 1, MAX_FLOORS), days: days(p.days, 0, 6),
      start: isoDate(p.start), end: isoDate(p.end), on: p.on === true,
    })).filter((p) => p.id),
    hours: Array.from({ length: 7 }, (_, i): Day => {
      const d = obj(week[i]);
      return { closed: d.closed !== false, open: hour(d.open, '09:00'), close: hour(d.close, '18:00') };
    }),
    closures: arr(v.closures, 60).map((c): Closure => ({ id: id(c.id), date: isoDate(c.date), reason: bi(c.reason, 90) })).filter((c) => c.id),
    faq: arr(v.faq, 20).map((f): Question => ({ id: id(f.id), q: bi(f.q, 140), a: bi(f.a, 600) })).filter((f) => f.id),
  };
}

// ---------- Revisión antes de publicar ----------

export interface Problem {
  section: Section;
  /** El sabor, la base, la combinación o la promo que hay que abrir. */
  id?: string;
  text: string;
}
export type Section = 'sabores' | 'extras' | 'combos' | 'promos' | 'horario' | 'textos';

const on = <T extends { available: boolean }>(x: T): T => ({ ...x, available: true });

export function problems(c: Content): Problem[] {
  const out: Problem[] = [];
  const add = (section: Section, text: string, id?: string) => out.push({ section, text, ...(id && { id }) });
  if (!c.flavors.length) add('sabores', 'Necesitas al menos un sabor.');
  c.flavors.forEach((x) => tr(x.name, 'es') || add('sabores', 'Hay un sabor sin nombre.', x.id));
  if (!c.bases.some((x) => x.available)) add('extras', 'Necesitas al menos una base disponible.');
  [...c.bases, ...c.toppings].forEach((x) => tr(x.name, 'es') || add('extras', 'Hay una base o un topping sin nombre.'));
  c.floors.forEach((p, i) => p > 0 || add('extras', `Falta el precio de ${i + 1} ${i ? 'pisos' : 'piso'}.`));
  c.floors.forEach((p, i) => i && p > 0 && p <= c.floors[i - 1] && add('extras', `${i + 1} pisos cuesta lo mismo o menos que ${i}.`));
  for (const x of c.combos) {
    const name = tr(x.name, 'es');
    if (!name) add('combos', 'Hay una combinación sin nombre.', x.id);
    if (!servable({ ...x }, { ...c, flavors: c.flavors.map(on), bases: c.bases.map(on), toppings: c.toppings.map(on) })) add('combos', `"${name || 'Combinación sin nombre'}" tiene algo que ya no existe o no tiene sabores.`, x.id);
  }
  for (const p of c.promos.filter((x) => x.on)) {
    const name = tr(p.name, 'es') || 'Promo sin nombre';
    if (!tr(p.name, 'es')) add('promos', 'Hay una promo sin nombre.', p.id);
    if (!p.start || !p.end) add('promos', `"${name}" necesita fecha de inicio y de fin.`, p.id);
    else if (p.end < p.start) add('promos', `"${name}" termina antes de empezar.`, p.id);
    if (p.percent < 1) add('promos', `"${name}" necesita un descuento de al menos 1 %.`, p.id);
    if (!p.floors.length) add('promos', `"${name}" no dice para cuántos pisos vale.`, p.id);
  }
  c.hours.forEach((d, i) => !d.closed && d.close <= d.open && add('horario', `El ${dayNames.es[i].toLowerCase()} cierra antes de abrir.`));
  c.closures.forEach((x) => x.date || add('horario', 'Hay un día cerrado sin fecha.'));
  if (!/^\d{8,15}$/.test(c.business.whatsapp)) add('horario', 'Escribe el WhatsApp con código de país, solo números. Ejemplo: 593 y los nueve dígitos del celular.');
  if (!c.business.name.trim()) add('horario', 'Falta el nombre del negocio.');
  if (!tr(c.hero.title, 'es')) add('textos', 'El título de la portada está vacío.');
  return out;
}

export const dayNames: Record<Lang, string[]> = {
  es: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

// ---------- Qué cambió (para la lista antes de publicar y el Historial) ----------

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function listChanges<T extends { id: string }>(before: T[], after: T[], name: (x: T) => string, detail: (a: T, b: T) => string[], what: string) {
  const out: string[] = [];
  const old = new Map(before.map((x) => [x.id, x]));
  const now = new Set(after.map((x) => x.id));
  for (const x of after) {
    const prev = old.get(x.id);
    if (!prev) out.push(`${what}: se agregó ${name(x) || 'uno sin nombre'}`);
    else if (!same(prev, x)) out.push(`${name(x) || 'Sin nombre'}: ${detail(prev, x).join(', ') || 'cambios'}`);
  }
  before.filter((x) => !now.has(x.id)).forEach((x) => out.push(`${what}: se eliminó ${name(x) || 'uno sin nombre'}`));
  const order = (l: T[], other: Set<string>) => l.filter((x) => other.has(x.id)).map((x) => x.id);
  if (!same(order(before, now), order(after, new Set(old.keys())))) out.push(`${what}: nuevo orden`);
  return out;
}

export function changes(a: Content, b: Content): string[] {
  const es = (x: Bi) => tr(x, 'es');
  const avail = (p: { available: boolean }, q: { available: boolean }) => (p.available !== q.available ? [q.available ? 'disponible otra vez' : 'agotado'] : []);
  const extra = (p: Extra, q: Extra) => [
    ...(p.price !== q.price ? [`precio ${priceChange(p.price, q.price)}`] : []),
    ...avail(p, q), ...(!same(p.image, q.image) ? ['foto'] : []), ...(!same(p.name, q.name) ? ['nombre'] : []),
  ];
  const out = [
    ...listChanges(a.flavors, b.flavors, (x) => es(x.name), (p, q) => [
      ...avail(p, q),
      ...(p.color !== q.color ? ['color'] : []),
      ...(!same([p.name, p.description, p.kind, p.bits], [q.name, q.description, q.kind, q.bits]) ? ['datos'] : []),
    ], 'Sabor'),
    ...listChanges(a.bases, b.bases, (x) => es(x.name), extra, 'Base'),
    ...listChanges(a.toppings, b.toppings, (x) => es(x.name), extra, 'Topping'),
    ...listChanges(a.combos, b.combos, (x) => es(x.name), (p, q) => [...(!same(p.name, q.name) ? ['nombre'] : []), ...(!same(cone({ ...p }), cone({ ...q })) ? ['receta'] : [])], 'Combinación'),
    ...listChanges(a.promos, b.promos, (p) => es(p.name), (p, q) => [
      ...(p.on !== q.on ? [q.on ? 'encendida' : 'apagada'] : []),
      ...(p.percent !== q.percent ? [`${p.percent} % → ${q.percent} %`] : []),
      ...(p.start !== q.start || p.end !== q.end ? ['fechas'] : []),
      ...(!same([p.floors, p.days], [q.floors, q.days]) ? ['pisos o días'] : []),
      ...(!same([p.name, p.text], [q.name, q.text]) ? ['textos'] : []),
    ], 'Promo'),
    ...listChanges(a.faq, b.faq, (f) => es(f.q), () => ['texto'], 'Pregunta'),
    ...listChanges(a.closures, b.closures, (c) => `Cerrado el ${c.date}`, () => [], 'Día cerrado'),
  ];
  a.floors.forEach((p, i) => p !== b.floors[i] && out.push(`Helado de ${i + 1} ${i ? 'pisos' : 'piso'}: ${priceChange(p, b.floors[i])}`));
  if (!same(a.notice, b.notice)) out.push(a.notice.on !== b.notice.on ? `Aviso de arriba: ${b.notice.on ? 'encendido' : 'apagado'}` : 'Aviso de arriba: texto');
  if (!same(a.hours, b.hours)) out.push('Horario de la semana');
  if (!same(a.business, b.business)) out.push('Datos de contacto');
  if (!same(a.hero, b.hero)) out.push('Portada');
  if (!same(a.story, b.story)) out.push('De dónde viene la fruta');
  return out;
}
