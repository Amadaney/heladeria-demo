import { describe, expect, it } from 'vitest';
import factory from '../src/data/contenido.json';
import { priceChange, INK, activePromos, changes, clean, contrast, groupHours, localNow, openState, priceOf, problems, promoState, repair, servable, todayPromos, tr, wallOf } from '../src/lib/rules';

const content = () => clean(structuredClone(factory));
const at = (iso: string) => new Date(iso); // Portoviejo = UTC-5

describe('contenido de fábrica', () => {
  it('pasa la limpieza sin perder nada y no tiene problemas', () => {
    expect(clean(factory)).toEqual(factory);
    expect(problems(content())).toEqual([]);
  });
});

const cone = { base: 'cono', flavors: ['coco', 'mora'], toppings: ['guinda'] };

describe('el helado', () => {
  it('se puede servir solo si todo existe y hay', () => {
    const c = content();
    expect(servable(cone, c)).toBe(true);
    expect(servable({ ...cone, flavors: [] }, c)).toBe(false);
    expect(servable({ ...cone, flavors: ['coco', 'coco', 'coco', 'coco'] }, c)).toBe(false);
    expect(servable({ ...cone, base: 'maceta' }, c)).toBe(false);
    c.toppings[0].available = false;
    expect(servable(cone, c)).toBe(false);
  });
  it('se repara quitando lo agotado y cambiando la base', () => {
    const c = content();
    c.bases[0].available = false;
    c.flavors.find((x) => x.id === 'coco')!.available = false;
    expect(repair(cone, c)).toEqual({ base: 'galleta', flavors: ['mora'], toppings: ['guinda'] });
  });
  it('las combinaciones de la casa se pueden servir', () => {
    content().combos.forEach((x) => expect(servable({ base: x.base, flavors: x.flavors, toppings: x.toppings }, content()), x.id).toBe(true));
  });
  it('cualquier color que elija el dueño deja leer el texto', () => {
    const all = [...content().flavors.map((x) => x.color), '#000000', '#ffffff', '#0000ff', '#ff0000', '#777777'];
    for (const x of all) expect(contrast(wallOf(x), INK), x).toBeGreaterThanOrEqual(4.5);
  });
});

describe('promos', () => {
  const promo = { ...content().promos[0], start: '2026-12-24', end: '2026-12-25', percent: 15 };
  it('vale desde el primer minuto hasta el último del día en Portoviejo', () => {
    const c = { ...content(), promos: [promo] };
    expect(activePromos(c, at('2026-12-24T04:59:00Z'))).toHaveLength(0); // 23:59 del 23
    expect(activePromos(c, at('2026-12-24T05:00:00Z'))).toHaveLength(1);
    expect(activePromos(c, at('2026-12-26T04:59:00Z'))).toHaveLength(1);
    expect(activePromos(c, at('2026-12-26T05:00:00Z'))).toHaveLength(0);
  });
  it('dice su estado', () => {
    expect(promoState(promo, '2026-12-20')).toBe('programada');
    expect(promoState(promo, '2026-12-26')).toBe('terminada');
    expect(promoState({ ...promo, on: false }, '2026-12-24')).toBe('apagada');
  });
  it('usa el mejor descuento, no los suma, y solo en su día y sus pisos', () => {
    const c = content();
    const p = { ...promo, start: '2026-12-01', end: '2026-12-31', floors: [2], days: [2] };
    c.promos = [{ ...p, percent: 10 }, { ...p, percent: 25 }];
    const [mon, tue] = ['2026-12-21T17:00:00Z', '2026-12-22T17:00:00Z'].map(at);
    expect(priceOf(cone, c, tue)).toMatchObject({ base: 375, final: 281, promo: c.promos[1] });
    expect(priceOf(cone, c, mon)).toMatchObject({ final: 375, promo: null });
    expect(priceOf({ ...cone, flavors: ['coco'] }, c, tue)).toMatchObject({ promo: null });
    expect([activePromos(c, mon).length, todayPromos(c, mon).length]).toEqual([2, 0]); // el lunes se anuncia, no descuenta
    expect(todayPromos({ ...c, promos: [{ ...p, days: [] }] }, mon)).toHaveLength(1);
  });
  it('sin sabores no cuesta nada', () => expect(priceOf({ ...cone, flavors: [] }, content(), new Date()).final).toBe(0));
});

describe('horario', () => {
  it('usa la hora de Portoviejo y no la de quien visita', () => {
    expect(localNow(at('2026-12-22T02:00:00Z'), 'America/Guayaquil')).toEqual({ date: '2026-12-21', time: '21:00', weekday: 1 });
  });
  it('abierto, antes de abrir, después de cerrar y día cerrado', () => {
    const c = content();
    expect(openState(c, at('2026-12-22T16:00:00Z'))).toMatchObject({ open: true, time: '21:00' });
    expect(openState(c, at('2026-12-22T13:00:00Z'))).toMatchObject({ open: false, time: '11:00', inDays: 0 });
    expect(openState(c, at('2026-12-28T03:00:00Z'))).toMatchObject({ open: false, inDays: 2, weekday: 2 }); // domingo noche → martes
  });
  it('respeta los días cerrados especiales', () => {
    const c = { ...content(), closures: [{ id: 'n', date: '2026-12-25', reason: { es: 'Navidad', en: '' } }] };
    const s = openState(c, at('2026-12-25T16:00:00Z'));
    expect(s).toMatchObject({ open: false, inDays: 1, weekday: 6 });
    expect(s.closure?.reason.es).toBe('Navidad');
  });
  it('no se cuelga si nunca abre', () => {
    const c = { ...content(), hours: content().hours.map((d) => ({ ...d, closed: true })) };
    expect(openState(c, new Date())).toMatchObject({ open: false, time: null });
  });
  it('junta días iguales', () => {
    expect(groupHours(content().hours).map((g) => [g.from, g.to])).toEqual([[1, 1], [2, 4], [5, 6], [0, 0]]);
  });
});

describe('limpieza', () => {
  it('no revienta con basura', () => {
    for (const x of [null, undefined, 3, 'x', [], { flavors: 'x', hours: [null], faq: [5] }]) expect(clean(x).hours).toHaveLength(7);
  });
  it('corta enlaces y fotos peligrosas', () => {
    const c = clean({
      business: { mapUrl: 'javascript:alert(1)', instagram: 'a"><b', whatsapp: '+593 99-123', timezone: 'Marte/Uno' },
      toppings: [{ id: 'a"b', image: { src: 'data:image/svg+xml;base64,AAAA' } }, { id: 'c', image: { src: '/img/../x' } }, { id: 'd', image: { src: 'https://x.co/a.webp" onerror="x' } }],
    });
    expect(c.business).toMatchObject({ mapUrl: '', instagram: 'ab', whatsapp: '59399123', timezone: 'America/Guayaquil' });
    expect(c.toppings.map((p) => [p.id, p.image])).toEqual([['ab', null], ['c', null], ['d', null]]);
  });
  it('corta colores que no son colores', () => {
    const c = clean({ flavors: [{ id: 'a', color: 'red;background:url(x)' }, { id: 'b', color: '#ABCDEF' }], combos: [{ id: 'c', flavors: ['x"y', 'b', 'b', 'b'], toppings: 'z' }] });
    expect(c.flavors.map((x) => x.color)).toEqual(['#f7f2e6', '#abcdef']);
    expect(c.combos[0]).toMatchObject({ flavors: ['xy', 'b', 'b'], toppings: [] });
  });
  it('usa el otro idioma si falta una traducción', () => {
    expect(tr({ es: 'Hola', en: ' ' }, 'en')).toBe('Hola');
  });
});

describe('antes de publicar', () => {
  it('encuentra los errores comunes', () => {
    const c = content();
    c.flavors[0].name = { es: '', en: '' };
    c.floors = [2, 1.5, 3];
    c.combos[0].flavors = ['no-existe'];
    c.promos[0].end = '2026-01-01';
    c.business.whatsapp = '099';
    c.hours[2].close = '08:00';
    expect(problems(c).map((p) => p.section)).toEqual(['sabores', 'extras', 'combos', 'promos', 'horario', 'horario']);
  });
  it('una combinación con un sabor agotado no impide publicar', () => {
    const c = content();
    c.flavors.forEach((x) => (x.available = false));
    expect(problems(c)).toEqual([]);
  });
  it('cuenta en palabras qué cambió', () => {
    const a = content();
    const b = content();
    expect(changes(a, b)).toEqual([]);
    b.floors[2] = 4.25;
    b.flavors[0].available = false;
    b.flavors[1].color = '#ffaa00';
    b.toppings[0].price = 0.5;
    b.combos.splice(3, 1);
    b.notice.on = true;
    expect(changes(a, b)).toEqual([
      'Mora: agotado', 'Maracuyá: color', 'Guinda: precio $0.35 → $0.50', 'Combinación: se eliminó El Corto', 'Helado de 3 pisos: $3.90 → $4.25', 'Aviso de arriba: encendido',
    ]);
    const o = content();
    o.flavors.reverse();
    expect(changes(a, o)).toEqual(['Sabor: nuevo orden']);
  });
});

describe('un precio que salta mucho', () => {
  it('avisa si parece que faltó el punto', () => {
    expect(priceChange(12.5, 1250)).toContain('revisa el punto');
    expect(priceChange(12.5, 1.25)).toContain('revisa el punto');
  });
  it('no molesta con un cambio normal ni con un producto nuevo', () => {
    expect(priceChange(12.5, 14)).toBe('$12.50 → $14.00');
    expect(priceChange(0, 14)).toBe('$0.00 → $14.00');
  });
});
