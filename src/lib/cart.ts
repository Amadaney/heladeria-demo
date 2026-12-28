// Lógica del pedido, sin tocar el HTML. Cada línea es un helado completo: "cono|mora.coco|guinda".
import { ui } from '../i18n/ui';
import { baseOf, cleanCone, flavorOf, lacking, money, priceOf, servable, toppingOf, tr } from './rules';
import type { Cone, Content, Lang } from './types';

export type Cart = Record<string, number>;
export const MAX_QTY = 20;
export const keyOf = (c: Cone) => [c.base, c.flavors.join('.'), [...c.toppings].sort().join('.')].join('|');
export const coneOf = (key: string): Cone => {
  const [base = '', flavors = '', toppings = ''] = key.split('|');
  return cleanCone({ base, flavors: flavors.split('.'), toppings: toppings.split('.') });
};

export const setQty = (cart: Cart, key: string, qty: number): Cart => {
  const next = { ...cart };
  const n = Math.max(0, Math.min(MAX_QTY, Math.round(qty)));
  if (n) next[key] = n;
  else delete next[key];
  return next;
};

/** "2 pisos en cono de waffle" */
export const title = (cone: Cone, content: Content, lang: Lang) => {
  const t = ui[lang];
  const n = cone.flavors.length;
  const base = baseOf(content, cone.base);
  return `${n} ${n === 1 ? t.floorOne : t.floors} ${t.in} ${base ? tr(base.name, lang).toLowerCase() : ''}`;
};
/** De arriba hacia abajo, como se ve: "Mora, Coco". */
export const flavorNames = (cone: Cone, content: Content, lang: Lang) =>
  [...cone.flavors].reverse().map((id) => tr(flavorOf(content, id)?.name ?? { es: '', en: '' }, lang)).filter(Boolean);
export const toppingNames = (cone: Cone, content: Content, lang: Lang) =>
  cone.toppings.map((id) => tr(toppingOf(content, id)?.name ?? { es: '', en: '' }, lang)).filter(Boolean);

/** Saca del pedido los helados que hoy no se pueden servir, y dice por qué. */
export function fit(cart: Cart, content: Content, lang: Lang) {
  const kept: Cart = {};
  const gone = new Set<string>();
  for (const [key, qty] of Object.entries(cart)) {
    if (!Number.isInteger(qty) || qty < 1) continue;
    const cone = coneOf(key);
    if (servable(cone, content)) kept[key] = Math.min(qty, MAX_QTY);
    else lacking(cone, content).forEach((x) => gone.add(tr(x.name, lang)));
  }
  return { kept, gone: [...gone] };
}

/** Líneas con el precio de hoy: el pedido guarda la receta, nunca precios viejos. */
export function lines(cart: Cart, content: Content, lang: Lang, now: Date) {
  return Object.entries(cart).map(([key, qty]) => {
    const cone = coneOf(key);
    const { base, final } = priceOf(cone, content, now);
    return {
      key, cone, qty, title: title(cone, content, lang), flavors: flavorNames(cone, content, lang), toppings: toppingNames(cone, content, lang),
      total: final * qty, saved: (base - final) * qty,
    };
  });
}
export type Line = ReturnType<typeof lines>[number];
export const sum = (list: Line[], key: 'total' | 'saved' | 'qty') => list.reduce((n, l) => n + l[key], 0);

/** Un número de ejemplo (código de país y solo ceros) no existe: nadie recibe mensajes por error. */
export const isFake = (whatsapp: string) => /^\d{1,3}0{8,}$/.test(whatsapp);
/** Con el número de ejemplo, WhatsApp deja que la persona elija a quién enviarlo. */
export const waUrl = (whatsapp: string, text: string) =>
  `https://wa.me/${isFake(whatsapp) ? '' : whatsapp}?text=${encodeURIComponent(text)}`;

/** Escrito piso por piso, para que quien sirve lo arme sin preguntar. */
export function orderText(list: Line[], content: Content, lang: Lang, d: { name: string; home: boolean; address: string; note: string }) {
  const t = ui[lang];
  return [
    t.hello.replace('{name}', () => content.business.name), '',
    ...list.flatMap((l) => [
      `${l.qty} × ${l.title}: ${money(l.total)}`,
      ...(l.toppings.length ? [`   ${t.roof}: ${l.toppings.join(` ${t.and} `)}`] : []),
      ...l.flavors.map((f, i) => `   ${t.floor} ${l.flavors.length - i}: ${f}`), '',
    ]),
    `${t.total}: ${money(sum(list, 'total'))}`,
    `${t.msgName}: ${d.name}`,
    `${t.delivery}: ${d.home ? t.home : t.pickup}`,
    ...(d.home && d.address ? [`${t.msgAddress}: ${d.address}`] : []),
    ...(d.note ? [`${t.note.replace(/ \(.*/, '')}: ${d.note}`] : []),
  ].join('\n');
}
