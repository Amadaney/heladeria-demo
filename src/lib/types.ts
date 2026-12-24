// Forma del contenido que el dueño puede cambiar desde el panel.
// La web y el panel usan estos mismos tipos.

export type Lang = 'es' | 'en';
export type Bi = Record<Lang, string>;

/** Foto. `cutout`: producto recortado, sin fondo; si no, la foto llena la tarjeta. */
export interface Img {
  src: string;
  small?: string;
  cutout: boolean;
}

export const kinds = ['agua', 'crema'] as const;
export const bitKinds = ['nada', 'semillas', 'trozos'] as const;

export interface Flavor {
  id: string;
  name: Bi;
  description: Bi;
  /** #rrggbb. Pinta la bola y el piso del edificio: no hace falta una foto por sabor. */
  color: string;
  kind: (typeof kinds)[number];
  bits: (typeof bitKinds)[number];
  available: boolean;
}

/** Una base (planta baja) o un topping (azotea). El precio se suma al del helado. */
export interface Extra {
  id: string;
  name: Bi;
  price: number;
  image: Img | null;
  available: boolean;
}

/** Un helado. Sabores de abajo hacia arriba. */
export interface Cone {
  base: string;
  flavors: string[];
  toppings: string[];
}

export interface Combo extends Cone {
  id: string;
  name: Bi;
}

export interface Promo {
  id: string;
  name: Bi;
  text: Bi;
  percent: number;
  /** Para helados de cuántos pisos: 1, 2 o 3. */
  floors: number[];
  /** Días de la semana en que vale (0 = domingo). Vacío = todos. */
  days: number[];
  /** AAAA-MM-DD, incluidos los dos días, en la hora del negocio. */
  start: string;
  end: string;
  on: boolean;
}

export interface Day {
  closed: boolean;
  open: string;
  close: string;
}

export interface Closure {
  id: string;
  date: string;
  reason: Bi;
}

export interface Question {
  id: string;
  q: Bi;
  a: Bi;
}

export interface Content {
  business: {
    name: string;
    whatsapp: string;
    address: Bi;
    mapUrl: string;
    email: string;
    instagram: string;
    delivery: Bi;
    timezone: string;
  };
  notice: { on: boolean; text: Bi };
  hero: { title: Bi; lead: Bi };
  story: { title: Bi; text: Bi };
  /** Precio de un helado de 1, 2 y 3 pisos. */
  floors: number[];
  flavors: Flavor[];
  bases: Extra[];
  toppings: Extra[];
  combos: Combo[];
  promos: Promo[];
  /** Posición 0 = domingo, como en Date.getDay(). */
  hours: Day[];
  closures: Closure[];
  faq: Question[];
}
