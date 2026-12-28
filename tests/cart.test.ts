import { describe, expect, it } from 'vitest';
import factory from '../src/data/contenido.json';
import { coneOf, fit, isFake, keyOf, lines, orderText, setQty, sum, waUrl } from '../src/lib/cart';
import { clean } from '../src/lib/rules';

const monday = new Date('2026-12-21T17:00:00Z');
const tuesday = new Date('2026-12-22T17:00:00Z');
const base = () => clean(structuredClone(factory));
const cone = { base: 'cono', flavors: ['coco', 'mora'], toppings: ['guinda'] };

describe('el pedido', () => {
  it('la receta va y vuelve, y el orden de los toppings no crea otro helado', () => {
    expect(coneOf(keyOf(cone))).toEqual(cone);
    expect(keyOf({ ...cone, toppings: ['mora', 'guinda'] })).toBe(keyOf({ ...cone, toppings: ['guinda', 'mora'] }));
    expect(keyOf({ ...cone, flavors: ['mora', 'coco'] })).not.toBe(keyOf(cone)); // el orden de los pisos sí importa
    expect(coneOf(keyOf({ base: 'vaso', flavors: ['mora'], toppings: [] })).toppings).toEqual([]);
  });
  it('suma, resta y pone un tope', () => {
    const k = keyOf(cone);
    expect(setQty({}, k, 500)).toEqual({ [k]: 20 });
    expect(setQty({ [k]: 1 }, k, 0)).toEqual({});
  });
  it('escribe el helado de arriba hacia abajo, con precio y entrega', () => {
    const c = base();
    const list = lines({ [keyOf(cone)]: 2 }, c, 'es', monday);
    expect(sum(list, 'total')).toBe(750); // 2 × (2.90 + 0.50 + 0.35)
    const text = orderText(list, c, 'es', { name: 'Ana & José', home: true, address: 'Calle 5 & Loja', note: 'Voy a las 5' });
    expect(text).toContain('Dirección: Calle 5 & Loja');
    expect(orderText(list, c, 'es', { name: 'Ana & José', home: false, address: 'Calle 5 & Loja', note: 'Voy a las 5' })).not.toContain('Calle 5');
    expect(text).toContain('2 × 2 pisos en cono de waffle: $7.50\n   Azotea: Guinda\n   Piso 2: Mora\n   Piso 1: Coco');
    expect(text).toContain('A domicilio');
    expect(text).toContain('Voy a las 5');
    expect(decodeURIComponent(waUrl('593123456789', text))).toContain('Ana & José');
  });
  it('el martes descuenta los de tres pisos', () => {
    const k = keyOf({ base: 'vaso', flavors: ['coco', 'mora', 'cafe'], toppings: [] });
    const [today, before] = [tuesday, monday].map((d) => lines({ [k]: 1 }, base(), 'es', d)[0]);
    expect([today.total, today.saved, before.total]).toEqual([293, 97, 390]);
  });
  it('saca lo agotado, dice qué fue y no revienta con datos dañados', () => {
    const c = base();
    c.flavors.find((x) => x.id === 'mora')!.available = false;
    const r = fit({ [keyOf(cone)]: 1, 'vaso|coco|': 2, 'nada|x|y': 1, basura: 1, 'vaso|cafe|': 'z' as never, '|': -3 }, c, 'es');
    expect(r.kept).toEqual({ 'vaso|coco|': 2 });
    expect(r.gone).toEqual(['Mora']);
  });
});

describe('el número de ejemplo', () => {
  it('se reconoce y nunca se abre un chat con él', () => {
    expect(isFake(base().business.whatsapp)).toBe(true);
    expect(waUrl(base().business.whatsapp, 'hola')).toBe('https://wa.me/?text=hola');
    expect(isFake('593123456789')).toBe(false);
  });
});
