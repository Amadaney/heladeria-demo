// Las pantallas del panel. Todas reciben el borrador y avisan con set(nuevoBorrador).
import { MAX_FLOORS, MAX_TOPPINGS, activePromos, dayNames, localNow, money, openState, priceOf, promoState, servable, tr } from '../lib/rules';
import type { Combo, Content, Extra, Flavor, Img, Promo } from '../lib/types';
import type { Version } from '../lib/store';
import { BiField, Card, Choice, Field, Many, Moves, Photo, PriceInput, Scoop, Switch, Thumb, moved, newId, swap } from './fields';

export interface Screen {
  c: Content;
  set: (c: Content) => void;
  upload: (b: Blob, cutout: boolean) => Promise<Img>;
  go: (tab: string, open?: string) => void;
  opened?: string;
}
const name = (p: { name: { es: string; en: string } }) => tr(p.name, 'es') || 'Sin nombre';
const empty = () => ({ es: '', en: '' });
const floorsText = (n: number) => `${n} ${n === 1 ? 'piso' : 'pisos'}`;

export function Home({ c, set, go }: Screen) {
  const now = new Date();
  const s = openState(c, now);
  const have = c.flavors.filter((x) => x.available).length;
  const promos = activePromos(c, now);
  const today = localNow(now, c.business.timezone).date;
  const next = c.promos.filter((p) => promoState(p, today) === 'programada').length;
  const hidden = c.combos.filter((x) => !servable(x, c));
  return (
    <>
      <h1>Hoy en tu web</h1>
      <div class="tiles">
        <button type="button" onClick={() => go('horario')}><b>{s.open ? 'Abierto' : 'Cerrado'}</b><span>{s.open ? `Hasta las ${s.time}` : s.time ? `Abre ${s.inDays === 0 ? 'hoy' : s.inDays === 1 ? 'mañana' : `el ${dayNames.es[s.weekday].toLowerCase()}`} a las ${s.time}` : 'Sin horario'}</span></button>
        <button type="button" onClick={() => go('sabores')}><b>{have}</b><span>{have === 1 ? 'sabor' : 'sabores'} para servir{c.flavors.length > have ? `, ${c.flavors.length - have} sin helado` : ''}</span></button>
        <button type="button" onClick={() => go('promos')}><b>{promos.length}</b><span>{promos.length === 1 ? 'promo activa' : 'promos activas'}{next ? `, ${next} por empezar` : ''}</span></button>
      </div>
      <Card title="¿Qué se acabó?">
        <p class="hint">Apaga lo que ya no tienes y toca Publicar. Nadie podrá pedirlo hasta que lo enciendas.</p>
        <ul class="quick">{c.flavors.map((x) => <li key={x.id}><Switch label={name(x)} on={x.available} onChange={(available) => set({ ...c, flavors: swap(c.flavors, { ...x, available }) })} /></li>)}</ul>
        <h3>Bases y toppings</h3>
        <ul class="quick">
          {c.bases.map((x) => <li key={x.id}><Switch label={name(x)} on={x.available} onChange={(available) => set({ ...c, bases: swap(c.bases, { ...x, available }) })} /></li>)}
          {c.toppings.map((x) => <li key={x.id}><Switch label={name(x)} on={x.available} onChange={(available) => set({ ...c, toppings: swap(c.toppings, { ...x, available }) })} /></li>)}
        </ul>
        {hidden.length > 0 && <p class="note">Mientras tanto, la web esconde {hidden.map((x) => `"${name(x)}"`).join(', ')} porque le falta algo.</p>}
      </Card>
      <Card title="Aviso arriba de la web">
        <Switch label="Mostrar el aviso" on={c.notice.on} onChange={(on) => set({ ...c, notice: { ...c.notice, on } })} />
        <BiField label="Texto del aviso" max={160} value={c.notice.text} onInput={(text) => set({ ...c, notice: { ...c.notice, text } })} />
      </Card>
    </>
  );
}

/** Al eliminar algo, sale también de las combinaciones. */
const without = (c: Content, id: string, key: 'flavors' | 'toppings') => c.combos.map((x) => ({ ...x, [key]: x[key].filter((i) => i !== id) })).filter((x) => x.flavors.length);

export function Flavors({ c, set, go, opened }: Screen) {
  const f = c.flavors.find((x) => x.id === opened);
  const put = (x: Flavor) => set({ ...c, flavors: swap(c.flavors, x) });
  if (f) {
    return (
      <>
        <button type="button" class="b b--text back" onClick={() => go('sabores')}>← Todos los sabores</button>
        <h1>{name(f)}</h1>
        <Card title="Cómo se ve">
          <div class="mix"><Scoop f={f} />
            <div class="field"><label for="color">Color del helado</label><input id="color" type="color" value={f.color} onInput={(e) => put({ ...f, color: (e.target as HTMLInputElement).value })} /><small>No necesitas foto: la web pinta la bola y su piso con este color.</small></div>
          </div>
          <Choice label="¿Lleva algo adentro?" value={f.bits} options={[['nada', 'Nada'], ['semillas', 'Semillas'], ['trozos', 'Trozos']]} onChange={(bits) => put({ ...f, bits })} />
        </Card>
        <Card title="Lo básico">
          <BiField label="Nombre" max={40} value={f.name} onInput={(v) => put({ ...f, name: v })} />
          <BiField label="Descripción" max={160} long help="Una frase: a qué sabe o de dónde viene." value={f.description} onInput={(description) => put({ ...f, description })} />
          <Choice label="Tipo" value={f.kind} options={[['agua', 'De agua'], ['crema', 'De crema']]} onChange={(kind) => put({ ...f, kind })} />
          <Switch label={f.available ? 'Disponible' : 'Agotado'} on={f.available} onChange={(available) => put({ ...f, available })} />
        </Card>
        <button type="button" class="b b--danger" onClick={() => { set({ ...c, flavors: c.flavors.filter((x) => x.id !== f.id), combos: without(c, f.id, 'flavors') }); go('sabores'); }}>Eliminar sabor</button>
      </>
    );
  }
  return (
    <>
      <div class="row"><h1>Sabores</h1><button type="button" class="b b--main" disabled={c.flavors.length >= 60} onClick={() => {
        const id = newId();
        set({ ...c, flavors: [{ id, name: empty(), description: empty(), color: '#e58fa8', kind: 'crema', bits: 'nada', available: true }, ...c.flavors] });
        go('sabores', id);
      }}>Agregar sabor</button></div>
      <ul class="list">{c.flavors.map((x, i) => (
        <li key={x.id}>
          <button type="button" class="open" onClick={() => go('sabores', x.id)}><Scoop f={x} /><span><b>{name(x)}</b><small>{x.available ? (x.kind === 'agua' ? 'De agua' : 'De crema') : 'Agotado'}</small></span></button>
          <Switch state={x.available ? 'Disponible' : 'Agotado'} label={`${name(x)} disponible`} on={x.available} onChange={(available) => put({ ...x, available })} />
          <Moves i={i} n={c.flavors.length} name={name(x)} move={(to) => set({ ...c, flavors: moved(c.flavors, i, to) })} />
        </li>
      ))}</ul>
      {!c.flavors.length && <p class="hint">Todavía no tienes sabores. Agrega el primero.</p>}
    </>
  );
}

function ExtraList({ s, k, title, add }: { s: Screen; k: 'bases' | 'toppings'; title: string; add: string }) {
  const { c, set, upload } = s;
  const list = c[k];
  const put = (x: Extra) => set({ ...c, [k]: swap(list, x) });
  return (
    <Card title={title}>
      {list.map((x, i) => (
        <details class="sub extra" key={x.id} open={!name(x) || !x.name.es}>
          <summary><Thumb img={x.image} /><span><b>{name(x)}</b><small>{!x.available ? 'Agotado' : x.price ? `Suma ${money(Math.round(x.price * 100))}` : 'Incluido en el precio'}</small></span></summary>
          <BiField label="Nombre" max={60} value={x.name} onInput={(v) => put({ ...x, name: v })} />
          <PriceInput label="Cuánto suma al precio" value={x.price} onInput={(price) => put({ ...x, price })} />
          <Photo label="Foto" value={x.image} upload={upload} onChange={(image) => put({ ...x, image })} />
          <Switch label={x.available ? 'Disponible' : 'Agotado'} on={x.available} onChange={(available) => put({ ...x, available })} />
          <div class="row"><button type="button" class="b b--text" onClick={() => set({ ...c, [k]: list.filter((y) => y.id !== x.id), combos: k === 'toppings' ? without(c, x.id, 'toppings') : c.combos })}>Eliminar</button>
            <Moves i={i} n={list.length} name={name(x)} move={(to) => set({ ...c, [k]: moved(list, i, to) })} /></div>
        </details>
      ))}
      <button type="button" class="b" disabled={list.length >= 30} onClick={() => set({ ...c, [k]: [...list, { id: newId(), name: empty(), price: 0, image: null, available: true }] })}>{add}</button>
    </Card>
  );
}

export function Extras(s: Screen) {
  const { c, set } = s;
  return (
    <>
      <h1>Precios, bases y toppings</h1>
      <Card title="Precio según los pisos">
        <div class="three">{c.floors.map((p, i) => <PriceInput key={i} label={`De ${floorsText(i + 1)}`} value={p} onInput={(v) => set({ ...c, floors: c.floors.map((x, k) => (k === i ? v : x)) })} />)}</div>
        <p class="hint">A este precio se suman la base y los toppings que tengan costo.</p>
      </Card>
      <ExtraList s={s} k="bases" title="Bases (la planta baja)" add="Agregar base" />
      <ExtraList s={s} k="toppings" title="Toppings (la azotea)" add="Agregar topping" />
    </>
  );
}

export function Combos({ c, set, go, opened }: Screen) {
  const x = c.combos.find((k) => k.id === opened);
  const put = (v: Combo) => set({ ...c, combos: swap(c.combos, v) });
  const price = (v: Combo) => money(priceOf(v, { ...c, promos: [] }, new Date()).base);
  if (x) {
    const free = Math.min(MAX_FLOORS, x.flavors.length + 1);
    return (
      <>
        <button type="button" class="b b--text back" onClick={() => go('combos')}>← Todas las combinaciones</button>
        <div class="row"><h1>{name(x)}</h1><b>{price(x)}</b></div>
        <Card title="La receta">
          <BiField label="Nombre" max={60} value={x.name} onInput={(v) => put({ ...x, name: v })} />
          {Array.from({ length: free }, (_, i) => free - 1 - i).map((i) => (
            <div class="field" key={i}><label for={`piso${i}`}>Piso {i + 1}</label>
              <select id={`piso${i}`} value={x.flavors[i] ?? ''} onChange={(e) => {
                const v = (e.target as HTMLSelectElement).value;
                const flavors = [...x.flavors];
                if (v) flavors[i] = v;
                else flavors.splice(i, 1);
                put({ ...x, flavors });
              }}><option value="">Vacío</option>{c.flavors.map((f) => <option key={f.id} value={f.id}>{name(f)}{f.available ? '' : ' (agotado)'}</option>)}</select></div>
          ))}
          <div class="field"><label for="base">Base</label>
            <select id="base" value={x.base} onChange={(e) => put({ ...x, base: (e.target as HTMLSelectElement).value })}>{!c.bases.some((b) => b.id === x.base) && <option value={x.base}>Elige una base</option>}{c.bases.map((b) => <option key={b.id} value={b.id}>{name(b)}</option>)}</select></div>
          <fieldset class="pills"><legend>Toppings, hasta {MAX_TOPPINGS}</legend>{c.toppings.map((k) => {
            const on = x.toppings.includes(k.id);
            return <label key={k.id}><input type="checkbox" checked={on} disabled={!on && x.toppings.length >= MAX_TOPPINGS} onChange={() => put({ ...x, toppings: on ? x.toppings.filter((i) => i !== k.id) : [...x.toppings, k.id] })} /><span>{name(k)}</span></label>;
          })}</fieldset>
        </Card>
        <button type="button" class="b b--danger" onClick={() => { set({ ...c, combos: c.combos.filter((k) => k.id !== x.id) }); go('combos'); }}>Eliminar combinación</button>
      </>
    );
  }
  return (
    <>
      <div class="row"><h1>Combinaciones</h1><button type="button" class="b b--main" disabled={c.combos.length >= 8} onClick={() => {
        const id = newId();
        set({ ...c, combos: [...c.combos, { id, name: empty(), base: c.bases[0]?.id ?? '', flavors: c.flavors.slice(0, 1).map((f) => f.id), toppings: [] }] });
        go('combos', id);
      }}>Crear combinación</button></div>
      <p class="hint">La primera es la que se ve al abrir la web. Puedes tener hasta 8.</p>
      <ul class="list">{c.combos.map((k, i) => (
        <li key={k.id}><button type="button" class="open" onClick={() => go('combos', k.id)}><span class="pct">{price(k)}</span><span><b>{name(k)}</b><small>{servable(k, c) ? k.flavors.map((id) => c.flavors.find((f) => f.id === id)).map((f) => f && name(f)).reverse().join(', ') : 'Escondida: le falta algo'}</small></span></button>
          <Moves i={i} n={c.combos.length} name={name(k)} move={(to) => set({ ...c, combos: moved(c.combos, i, to) })} /></li>
      ))}</ul>
    </>
  );
}

const stateText = { activa: 'Activa', programada: 'Por empezar', terminada: 'Terminó', apagada: 'Apagada' };
const shortDate = (d: string) => (d ? new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`)) : 'sin fecha');

export function Promos({ c, set, go, opened }: Screen) {
  const today = localNow(new Date(), c.business.timezone).date;
  const p = c.promos.find((x) => x.id === opened);
  const put = (x: Promo) => set({ ...c, promos: swap(c.promos, x) });

  if (p) {
    return (
      <>
        <button type="button" class="b b--text back" onClick={() => go('promos')}>← Todas las promos</button>
        <div class="row"><h1>{name(p)}</h1><span class={`state s-${promoState(p, today)}`}>{stateText[promoState(p, today)]}</span></div>
        <Card title="La promo">
          <Switch label="Promo encendida" on={p.on} onChange={(on) => put({ ...p, on })} />
          <BiField label="Título" max={80} value={p.name} onInput={(v) => put({ ...p, name: v })} />
          <BiField label="Frase corta" max={200} help="No repitas el día ni la fecha: la web los agrega." value={p.text} onInput={(text) => put({ ...p, text })} />
          <Field label="Descuento en %" inputMode="numeric" value={p.percent ? String(p.percent) : ''} onInput={(v) => put({ ...p, percent: Math.min(90, Number(v.replace(/\D/g, '')) || 0) })} help="De 1 a 90. Se aplica al helado completo, con base y toppings." />
        </Card>
        <Card title="Cuándo y para cuáles">
          <Many label="Helados de" value={p.floors} options={[[1, '1 piso'], [2, '2 pisos'], [3, '3 pisos']]} onChange={(floors) => put({ ...p, floors })} />
          <Many label="Solo estos días" value={p.days} options={[1, 2, 3, 4, 5, 6, 0].map((d) => [d, dayNames.es[d]])} onChange={(days) => put({ ...p, days })} />
          <p class="hint">Sin días marcados, vale todos.{p.days.length > 0 && p.days.every((d) => c.hours[d].closed) ? ' Ojo: esos días estás cerrado.' : ''}</p>
          <div class="two">
            <Field label="Empieza" type="date" value={p.start} onInput={(start) => put({ ...p, start })} />
            <Field label="Termina" type="date" value={p.end} onInput={(end) => put({ ...p, end })} />
          </div>
          <p class="hint">Se enciende y se apaga sola, con la hora de tu negocio. Los dos días cuentan.</p>
        </Card>
        <button type="button" class="b b--danger" onClick={() => { set({ ...c, promos: c.promos.filter((x) => x.id !== p.id) }); go('promos'); }}>Eliminar promo</button>
      </>
    );
  }
  return (
    <>
      <div class="row"><h1>Promos</h1><button type="button" class="b b--main" onClick={() => {
        const id = newId();
        set({ ...c, promos: [{ id, name: empty(), text: empty(), percent: 10, floors: [1, 2, 3], days: [], start: today, end: today, on: true }, ...c.promos] });
        go('promos', id);
      }}>Crear promo</button></div>
      <ul class="list">{c.promos.map((x) => (
        <li key={x.id}><button type="button" class="open" onClick={() => go('promos', x.id)}><span class="pct">{x.percent} %</span><span><b>{name(x)}</b><small>{shortDate(x.start)} al {shortDate(x.end)}</small></span></button>
          <span class={`state s-${promoState(x, today)}`}>{stateText[promoState(x, today)]}</span></li>
      ))}</ul>
      {!c.promos.length && <p class="hint">Crea una promo con fechas y descuento. La web cambia los precios sola.</p>}
    </>
  );
}

export function Schedule({ c, set }: Screen) {
  const b = c.business;
  const biz = (v: Partial<typeof b>) => set({ ...c, business: { ...b, ...v } });
  return (
    <>
      <h1>Horario y contacto</h1>
      <Card title="Horario de la semana">
        <ul class="week">{[1, 2, 3, 4, 5, 6, 0].map((w) => {
          const d = c.hours[w];
          const put = (v: Partial<typeof d>) => set({ ...c, hours: c.hours.map((x, i) => (i === w ? { ...x, ...v } : x)) });
          const time = (k: 'open' | 'close', label: string) => <input type="time" aria-label={`${dayNames.es[w]}, ${label}`} value={d[k]} onInput={(e) => { const v = (e.target as HTMLInputElement).value; if (v) put({ [k]: v }); }} />;
          return <li key={w}><Switch label={dayNames.es[w]} on={!d.closed} onChange={(on) => put({ closed: !on })} />{d.closed ? <span class="hint">Cerrado</span> : <span class="times">{time('open', 'abre')} a {time('close', 'cierra')}</span>}</li>;
        })}</ul>
      </Card>
      <Card title="Días cerrados">
        <p class="hint">Feriados o vacaciones. Ese día la web dice que está cerrado.</p>
        {c.closures.map((x) => {
          const put = (v: typeof x) => set({ ...c, closures: swap(c.closures, v) });
          return <div class="sub" key={x.id}><Field label="Fecha" type="date" value={x.date} onInput={(date) => put({ ...x, date })} /><BiField label="Motivo" max={90} value={x.reason} onInput={(reason) => put({ ...x, reason })} /><button type="button" class="b b--text" onClick={() => set({ ...c, closures: c.closures.filter((k) => k.id !== x.id) })}>Quitar este día</button></div>;
        })}
        <button type="button" class="b" onClick={() => set({ ...c, closures: [...c.closures, { id: newId(), date: '', reason: { es: '', en: '' } }] })}>Agregar día cerrado</button>
      </Card>
      <Card title="Contacto">
        <Field label="Nombre del negocio" max={60} value={b.name} onInput={(v) => biz({ name: v })} />
        <Field label="WhatsApp donde llegan los pedidos" inputMode="tel" max={16} help="Con código de país y solo números. El de Ecuador empieza con 593 y sigue sin el 0." value={b.whatsapp} onInput={(v) => biz({ whatsapp: v.replace(/\D/g, '') })} />
        <BiField label="Dirección" max={160} value={b.address} onInput={(address) => biz({ address })} />
        <Field label="Enlace de Google Maps" type="url" help="En Google Maps: Compartir, y copia el enlace." value={b.mapUrl} onInput={(mapUrl) => biz({ mapUrl })} />
        <BiField label="Entrega a domicilio" max={160} value={b.delivery} onInput={(delivery) => biz({ delivery })} />
        <Field label="Correo" type="email" max={120} value={b.email} onInput={(email) => biz({ email })} />
        <Field label="Usuario de Instagram" max={40} help="Sin la @. Déjalo vacío para no mostrarlo." value={b.instagram} onInput={(v) => biz({ instagram: v.replace(/[^\w.]/g, '') })} />
      </Card>
    </>
  );
}

export function Texts({ c, set }: Screen) {
  return (
    <>
      <h1>Textos de la web</h1>
      <Card title="Portada">
        <BiField label="Título" max={90} help="Corto: seis palabras o menos." value={c.hero.title} onInput={(title) => set({ ...c, hero: { ...c.hero, title } })} />
        <BiField label="Texto" max={260} long value={c.hero.lead} onInput={(lead) => set({ ...c, hero: { ...c.hero, lead } })} />
      </Card>
      <Card title="De dónde viene la fruta">
        <BiField label="Título" max={90} value={c.story.title} onInput={(title) => set({ ...c, story: { ...c.story, title } })} />
        <BiField label="Texto" max={900} long value={c.story.text} onInput={(text) => set({ ...c, story: { ...c.story, text } })} />
      </Card>
      <Card title="Preguntas frecuentes">
        {c.faq.map((f, i) => {
          const put = (v: typeof f) => set({ ...c, faq: swap(c.faq, v) });
          return <div class="sub" key={f.id}><BiField label="Pregunta" max={140} value={f.q} onInput={(q) => put({ ...f, q })} /><BiField label="Respuesta" max={600} long value={f.a} onInput={(a) => put({ ...f, a })} />
            <div class="row"><button type="button" class="b b--text" onClick={() => set({ ...c, faq: c.faq.filter((x) => x.id !== f.id) })}>Quitar pregunta</button><Moves i={i} n={c.faq.length} name="la pregunta" move={(to) => set({ ...c, faq: moved(c.faq, i, to) })} /></div></div>;
        })}
        <button type="button" class="b" disabled={c.faq.length >= 20} onClick={() => set({ ...c, faq: [...c.faq, { id: newId(), q: { es: '', en: '' }, a: { es: '', en: '' } }] })}>Agregar pregunta</button>
      </Card>
    </>
  );
}

export function History({ list, live, onRestore }: { list: Version[] | null; live: number; onRestore: (v: Version) => void }) {
  const when = (d: string) => new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d));
  return (
    <>
      <h1>Historial</h1>
      <p class="hint">Cada vez que publicas queda guardada una copia. Al volver a una, primero la ves como borrador.</p>
      {list === null ? <p class="hint">Cargando…</p> : !list.length ? <p class="hint">Todavía no has publicado cambios.</p> : (
        <ul class="list">{list.map((v) => <li key={v.version}><span class="open"><span><b>{when(v.date)}</b><small>{v.version === live ? 'Es la que se ve ahora' : `Versión ${v.version}`}</small></span></span>{v.version !== live && <button type="button" class="b" onClick={() => onRestore(v)}>Volver a esta</button>}</li>)}</ul>
      )}
    </>
  );
}
