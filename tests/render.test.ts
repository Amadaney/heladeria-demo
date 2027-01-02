import { describe, expect, it } from 'vitest';
import factory from '../src/data/contenido.json';
import { ROOF, firstCone, regions, type RegionName } from '../src/lib/render';
import { clean } from '../src/lib/rules';

const now = new Date('2026-12-22T15:00:00Z');
const base = () => clean(structuredClone(factory));

describe('lo que se dibuja en la web', () => {
  it('la portada dice el precio que está en el panel', () => {
    const c = base();
    c.floors[0] = 2.1;
    expect(regions.lead({ content: c, lang: 'es', now } as Parameters<typeof regions.lead>[0])).toContain('Desde $2.10.');
  });
  it('ningún texto del panel puede meter HTML', () => {
    const c = base();
    const evil = '"><img src=x onerror=alert(1)><script>x</script>';
    const b = { es: evil, en: evil };
    for (const x of [...c.flavors, ...c.bases, ...c.toppings, ...c.combos]) x.name = b;
    c.flavors[0].description = c.promos[0].name = c.promos[0].text = c.hero.title = c.hero.lead = b;
    c.flavors[0].color = 'red" onclick="x';
    c.story.title = c.story.text = c.faq[0].q = c.faq[0].a = c.business.address = c.business.delivery = b;
    c.notice = { on: true, text: b };
    c.business.name = c.business.email = c.business.instagram = evil;
    c.business.mapUrl = 'javascript:alert(1)';
    for (const sel of [0, 1, 3, 4]) {
      const html = (Object.keys(regions) as RegionName[]).map((r) => regions[r]({ content: clean(c), lang: 'es', now, sel })).join('');
      expect(html).not.toMatch(/<script|<img src=x|javascript:|onclick/);
    }
  });
  const cone = { base: 'vaso', flavors: ['mora'], toppings: [] as string[] };
  it('el ascensor solo llega al siguiente piso libre', () => {
    const html = regions.lift({ content: base(), lang: 'es', now, cone, sel: 1 });
    expect(html).toMatch(/data-floor="3"[^>]* disabled/);
    expect(html).not.toMatch(/data-floor="2"[^>]* disabled/);
    expect(regions.lift({ content: base(), lang: 'es', now, cone: { ...cone, flavors: [] }, sel: 1 })).toMatch(/data-floor="4"[^>]* disabled/);
  });
  it('la fachada pinta el piso del sabor y deja libres los demás', () => {
    const html = regions.bands({ content: base(), lang: 'es', now, cone, sel: 1 });
    expect(html).toMatch(/data-band="1"[^]*?Mora/);
    expect(html.match(/Piso libre/g)).toHaveLength(2);
  });
  it('un sabor agotado no se puede elegir, y su combinación desaparece', () => {
    const c = base();
    c.flavors.find((x) => x.id === 'pitahaya')!.available = false;
    expect(regions.options({ content: c, lang: 'es', now, cone, sel: 2 })).toMatch(/data-id="pitahaya"[^>]* disabled/);
    expect(regions.flavors({ content: c, lang: 'es', now })).not.toContain('data-put="pitahaya"');
    expect(regions.combos({ content: c, lang: 'es', now })).not.toContain('La Costa');
    expect(firstCone(c)).toMatchObject({ base: 'galleta' });
  });
  it('con dos toppings ya no se puede sumar otro', () => {
    const html = regions.options({ content: base(), lang: 'es', now, cone: { ...cone, toppings: ['mora', 'guinda'] }, sel: ROOF });
    expect(html.match(/ disabled/g)).toHaveLength(3);
  });
  it('la promo dice sus días', () => {
    const c = base();
    expect(regions.promo({ content: c, lang: 'es', now })).toContain('Todos los martes');
    c.promos[0].days = [0, 5, 6];
    expect(regions.promo({ content: c, lang: 'es', now })).toContain('Todos los domingos, viernes y sábados');
  });
  it('si todo se agota, la web no se rompe', () => {
    const c = base();
    [...c.flavors, ...c.bases].forEach((x) => (x.available = false));
    for (const r of Object.keys(regions) as RegionName[]) expect(() => regions[r]({ content: c, lang: 'en', now })).not.toThrow();
  });
  it('sin promos activas no dibuja el bloque', () => {
    const c = base();
    c.promos.forEach((p) => (p.on = false));
    expect(regions.promo({ content: c, lang: 'es', now }).trim()).toBe('');
  });
  it('sin inglés, la web en inglés usa el español', () => {
    const c = base();
    c.hero.title = { es: 'Solo español', en: '' };
    expect(regions.h1({ content: c, lang: 'en', now })).toContain('Solo español');
  });
});
