// Las partes de la web que dependen del contenido del dueño, como HTML.
// Astro las usa al construir la página (buena para Google) y el navegador las vuelve a usar
// al armar el helado, cuando hay contenido más nuevo o en la vista previa del panel. Todo texto pasa por esc().
import { ui } from '../i18n/ui';
import { flavorNames, title, toppingNames } from './cart';
import {
  MAX_FLOORS, MAX_TOPPINGS, activePromos, baseOf, cents, dayNames, flavorOf, groupHours, localNow, money, openState, priceOf, repair, servable, toppingOf, tr, wallOf,
} from './rules';
import type { Cone, Content, Extra, Flavor, Img, Lang, Promo } from './types';

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function picture(img: Img | null, sizes = '', attrs = 'loading="lazy" decoding="async"') {
  if (!img) return '<span class="nophoto" aria-hidden="true"></span>';
  const set = img.small ? ` srcset="${esc(img.small)} 520w, ${esc(img.src)} 1100w" sizes="${sizes}"` : '';
  return `<img class="${img.cutout ? 'cutout' : 'cover'}" src="${esc(img.src)}"${set} alt="" ${attrs}>`;
}

export const ROOF = MAX_FLOORS + 1;
export interface Ctx {
  content: Content;
  lang: Lang;
  now: Date;
  /** El helado que la persona está armando. */
  cone?: Cone;
  /** Piso elegido en el ascensor: 0 = base, 1 a 3 = sabores, 4 = azotea. */
  sel?: number;
}

/** Con el que abre la web: la primera combinación que hoy se puede servir. */
export function firstCone(content: Content): Cone {
  const x = content.combos.find((c) => servable(c, content));
  if (x) return { base: x.base, flavors: x.flavors, toppings: x.toppings };
  return repair({ base: '', flavors: content.flavors.filter((f) => f.available).slice(0, 1).map((f) => f.id), toppings: [] }, content);
}
const coneIn = (c: Ctx) => c.cone ?? firstCone(c.content);
const selIn = (c: Ctx) => c.sel ?? coneIn(c).flavors.length;

const longDate = (iso: string, lang: Lang) =>
  iso ? new Intl.DateTimeFormat(lang === 'es' ? 'es-EC' : 'en-US', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`)) : '';

function openText({ content, lang, now }: Ctx) {
  const t = ui[lang];
  const s = openState(content, now);
  if (s.open) return `${t.openNow} ${s.time}`;
  if (!s.time) return t.closedNow;
  if (s.inDays === 0) return `${t.opensToday} ${s.time}`;
  if (s.inDays === 1) return `${t.opensTomorrow} ${s.time}`;
  const day = dayNames[lang][s.weekday];
  return `${t.opens} ${lang === 'es' ? day.toLowerCase() : day} ${t.at} ${s.time}`;
}

/** Una bola: la misma foto, teñida con el color del sabor. */
export const scoop = (f: Flavor) => `<span class="bola ${f.bits}" style="--c:${esc(f.color)}"></span>`;

/** El helado entero, apilado de abajo hacia arriba. */
export function tower(cone: Cone, content: Content, eager = false) {
  const attrs = eager ? 'decoding="async"' : undefined;
  const base = baseOf(content, cone.base);
  const flavors = cone.flavors.map((x) => flavorOf(content, x)).filter((x) => !!x);
  const tops = cone.toppings.map((x) => toppingOf(content, x)).filter((x) => !!x);
  return `<span class="tower n${flavors.length}">
    ${base ? `<span class="tower__base b-${esc(base.id)}">${picture(base.image, '260px', attrs)}</span>` : ''}
    ${flavors.map((f, i) => `<span class="tower__bola" data-at="${i + 1}" style="--i:${i}">${scoop(f)}</span>`).join('')}
    ${tops.map((x, i) => `<span class="tower__top t${tops.length}-${i} t-${esc(x.id)}" data-top="${esc(x.id)}">${picture(x.image, '160px', attrs)}</span>`).join('')}</span>`;
}

export const priceHtml = (cone: Cone, { content, lang, now }: Ctx) => {
  const { base, final } = priceOf(cone, content, now);
  return final < base
    ? `<span class="visually-hidden">${ui[lang].before} </span><s>${money(base)}</s> <strong><span class="visually-hidden">${ui[lang].now} </span>${money(final)}</strong>`
    : `<strong>${money(base)}</strong>`;
};

const PAVEMENT = '#efe4d6';
const when = (p: Promo, lang: Lang) => {
  const t = ui[lang];
  if (!p.days.length) return t.everyDay;
  const names = p.days.map((d) => (lang === 'es' ? dayNames.es[d].toLowerCase().replace(/([^s])$/, '$1s') : dayNames.en[d]));
  return `${t.every} ${names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t.and} ${names.at(-1)}` : names[0]}`;
};

export const regions = {
  brand: ({ content }: Ctx) => esc(content.business.name),

  notice: ({ content, lang }: Ctx) => {
    const text = tr(content.notice.text, lang);
    return content.notice.on && text ? `<p class="notice"><span class="wrap">${esc(text)}</span></p>` : '';
  },

  h1: ({ content, lang }: Ctx) => esc(tr(content.hero.title, lang)),
  // El precio sale del panel: así la portada nunca contradice a la tienda.
  lead: ({ content, lang }: Ctx) => `${esc(tr(content.hero.lead, lang))}${content.floors[0] ? ` ${ui[lang].fromPrice} ${money(cents(content.floors[0]))}.` : ''}`,

  /** La fachada: un piso por sabor, pintado de su color. */
  bands: (ctx: Ctx) => {
    const { content, lang } = ctx;
    const t = ui[lang];
    const cone = coneIn(ctx);
    const sel = selIn(ctx);
    const row = (n: number, tag: string, name: string, wall: string, empty = false) =>
      `<li class="band${empty ? ' is-empty' : ''}" data-band="${n}" style="--wall:${wall}"><button type="button" data-floor="${n}" aria-pressed="${n === sel}"${n > cone.flavors.length + 1 && n < ROOF ? ' disabled' : ''}><small>${tag}</small> <span class="band__name">${name}</span></button></li>`;
    const floors = [3, 2, 1].map((n) => {
      const f = flavorOf(content, cone.flavors[n - 1] ?? '');
      return row(n, `${t.floor} ${n}`, f ? esc(tr(f.name, lang)) : t.emptyFloor, f ? wallOf(f.color) : '#f3f7f6', !f);
    });
    const base = baseOf(content, cone.base);
    return floors.join('') + row(0, t.ground, base ? esc(tr(base.name, lang)) : '', PAVEMENT);
  },

  stack: (ctx: Ctx) => tower(coneIn(ctx), ctx.content, true),

  /** Los botones del ascensor. */
  lift: (ctx: Ctx) => {
    const t = ui[ctx.lang];
    const n = coneIn(ctx).flavors.length;
    const sel = selIn(ctx);
    return [ROOF, 3, 2, 1, 0].map((f) => {
      const [face, name] = f === ROOF ? [t.roofShort, t.roof] : f ? [String(f), `${t.floor} ${f}`] : [t.groundShort, t.ground];
      return `<button type="button" data-floor="${f}" aria-pressed="${f === sel}" aria-label="${face === name.at(-1) ? name : `${face}, ${name}`}"${(f === ROOF && !n) || (f !== ROOF && f > n + 1) ? ' disabled' : ''}>${face}</button>`;
    }).join('');
  },

  options: (ctx: Ctx) => {
    const { content, lang } = ctx;
    const t = ui[lang];
    const cone = coneIn(ctx);
    const sel = selIn(ctx);
    const opt = (kind: string, x: Flavor | Extra, on: boolean, art: string, extra: string, full = false) =>
      `<button type="button" class="opt" data-pick="${kind}" data-id="${esc(x.id)}" aria-pressed="${on}"${x.available && (!full || on) ? '' : ' disabled'}><span class="opt__art">${art}</span><span>${esc(tr(x.name, lang))}<small>${x.available ? extra : t.soldOut}</small></span></button>`;
    const plus = (x: Extra) => (x.price ? `+ ${money(Math.round(x.price * 100))}` : t.free);
    const wrap = (title: string, hint: string, items: string[], cls: string, foot = '') =>
      `<h2 id="lift-title">${title}</h2>${hint ? `<p class="plate__hint">${hint}</p>` : ''}<div class="opts ${cls}" role="group" aria-labelledby="lift-title">${items.join('')}</div>${foot}`;
    if (sel === 0) return wrap(t.pickBase, '', content.bases.map((x) => opt('base', x, x.id === cone.base, picture(x.image, '60px'), plus(x))), 'opts--big');
    if (sel === ROOF) return wrap(t.pickTop, t.topHint, content.toppings.map((x) => opt('top', x, cone.toppings.includes(x.id), picture(x.image, '60px'), plus(x), cone.toppings.length >= MAX_TOPPINGS)), 'opts--big');
    const now = cone.flavors[sel - 1];
    return wrap(`${t.pickFlavor} ${sel}?`, '', content.flavors.map((x) => opt('flavor', x, x.id === now, scoop(x), t[x.kind])), '',
      now ? `<button type="button" class="link" data-remove="${sel}">${t.removeFloor}</button>` : '');
  },

  sum: (ctx: Ctx) => {
    const t = ui[ctx.lang];
    const cone = coneIn(ctx);
    const n = cone.flavors.length;
    return `<p class="sum__price"><span>${n ? `${n} ${n === 1 ? t.floorOne : t.floors}` : t.needFlavor}</span> ${n ? priceHtml(cone, ctx) : ''}</p>`;
  },

  flavorsTitle: ({ content, lang }: Ctx) => (content.flavors.filter((x) => x.available).length === 10 ? ui[lang].flavorsTitle : ui[lang].flavorsTitleN),

  flavors: ({ content, lang }: Ctx) => {
    const t = ui[lang];
    return content.flavors.map((f) => {
      const name = esc(tr(f.name, lang));
      return `<li class="sabor${f.available ? '' : ' is-out'}" style="--wall:${wallOf(f.color)}"><div class="sabor__in wrap">
        <h3>${name}</h3><span class="sabor__bola" aria-hidden="true">${scoop(f)}</span>
        <p><b>${t[f.kind]}.</b> ${esc(tr(f.description, lang))}</p>
        ${f.available ? `<button type="button" class="btn" data-put="${esc(f.id)}" aria-label="${t.put}: ${name}">${t.put}</button>` : `<span class="sabor__out">${t.soldOut}</span>`}</div></li>`;
    }).join('');
  },

  /** Cada combinación es un edificio de la cuadra, con tantos pisos como sabores. */
  combos: (ctx: Ctx) => {
    const { content, lang } = ctx;
    const t = ui[lang];
    return content.combos.filter((x) => servable(x, content)).slice(0, 8).map((x) => {
      const name = esc(tr(x.name, lang));
      const walls = [...x.flavors].reverse().map((id) => `<i style="--wall:${wallOf(flavorOf(content, id)!.color)}"></i>`).join('');
      const tops = toppingNames(x, content, lang);
      return `<li class="casa n${x.flavors.length}"><div class="casa__edificio" aria-hidden="true"><span class="casa__pisos">${walls}</span>${tower(x, content)}</div>
        <div class="casa__pie"><h3>${name}</h3><p>${esc(flavorNames(x, content, lang).join(', '))}${tops.length ? ` ${t.with} ${esc(tops.join(` ${t.and} `).toLowerCase())}` : ''}. ${esc(title(x, content, lang))}.</p>
        <p class="price">${priceHtml(x, ctx)}</p><button type="button" class="btn" data-combo="${esc(x.id)}" aria-label="${t.buildThis}: ${name}">${t.buildThis}</button></div></li>`;
    }).join('');
  },

  promo: ({ content, lang, now }: Ctx) =>
    activePromos(content, now).map((p) => {
      const t = ui[lang];
      const x = content.combos.find((c) => p.floors.includes(c.flavors.length) && servable(c, content));
      const year = `${lang === 'es' ? ' de' : ','} ${p.end.slice(0, 4)}`;
      return `<article class="promo"><div class="promo__in wrap">
        <p class="promo__off">−${p.percent} %</p>
        <div class="promo__text"><h2>${esc(tr(p.name, lang))}</h2><p>${esc(tr(p.text, lang))} ${when(p, lang)}. ${t.promoUntil} ${longDate(p.end, lang)}${year}.</p>
        ${x ? `<button type="button" class="btn" data-combo="${esc(x.id)}">${p.floors.join() === '3' ? t.promoCta : t.promoCtaAny}</button>` : `<a class="btn" href="#arma">${t.promoCtaAny}</a>`}</div>
        <div class="promo__art" aria-hidden="true">${x ? tower(x, content) : ''}</div></div></article>`;
    }).join(''),

  story: ({ content, lang }: Ctx) => `<h2>${esc(tr(content.story.title, lang))}</h2>${tr(content.story.text, lang).split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join('')}`,

  faq: ({ content, lang }: Ctx) =>
    content.faq.filter((f) => tr(f.q, lang) && tr(f.a, lang)).map((f) => `<details><summary>${esc(tr(f.q, lang))}<i aria-hidden="true"></i></summary><p>${esc(tr(f.a, lang))}</p></details>`).join(''),

  place: ({ content, lang }: Ctx) => {
    // "Urdesa, Guayaquil" en dos líneas; una dirección larga queda en una sola.
    const [a, ...rest] = tr(content.business.address, lang).split(', ');
    return rest.length === 1 ? `${esc(a)},<br>${esc(rest[0])}` : esc([a, ...rest].join(', '));
  },
  open: (ctx: Ctx) => `<p class="open ${openState(ctx.content, ctx.now).open ? 'is-open' : ''}">${esc(openText(ctx))}</p>`,

  hours: ({ content, lang, now }: Ctx) => {
    const t = ui[lang];
    const n = dayNames[lang];
    const low = (s: string) => (lang === 'es' ? s.toLowerCase() : s);
    const rows = groupHours(content.hours).map((g) => `<div><dt>${g.from === g.to ? n[g.from] : `${n[g.from]} ${t.to} ${low(n[g.to])}`}</dt><dd>${g.day.closed ? t.closed : `${g.day.open} – ${g.day.close}`}</dd></div>`);
    const today = localNow(now, content.business.timezone).date;
    const special = content.closures.filter((c) => c.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4)
      .map((c) => `<div class="special"><dt>${longDate(c.date, lang)}${tr(c.reason, lang) ? ` (${esc(tr(c.reason, lang))})` : ''}</dt><dd>${t.closed}</dd></div>`);
    return rows.concat(special).join('');
  },

  contact: ({ content, lang }: Ctx) => {
    const t = ui[lang];
    const b = content.business;
    const link = (href: string, text: string) => `<a href="${esc(href)}"${href.startsWith('https') ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(text)}</a>`;
    return [
      `<p>${esc(tr(b.delivery, lang))}</p>`,
      b.mapUrl && `<p>${link(b.mapUrl, t.map)}</p>`,
      b.email && `<p>${link(`mailto:${b.email}`, b.email)}</p>`,
      b.instagram && `<p>${link(`https://instagram.com/${b.instagram}`, `@${b.instagram}`)}</p>`,
      `<p>WhatsApp +${esc(b.whatsapp)}</p>`,
    ].filter(Boolean).join('');
  },
} satisfies Record<string, (ctx: Ctx) => string>;

export type RegionName = keyof typeof regions;
