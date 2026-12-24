# Tres Pisos, demo de heladería

Heladería ficticia. Armas tu helado como un edificio (base, hasta tres sabores y toppings) y lo pides por WhatsApp. ES/EN y panel del dueño en `/panel/`.

**Ver en línea:** https://tres-pisos-demo.netlify.app

```bash
npm install
npm run dev
```

Pruebas: `npm test`, `npm run check`, `npm run build`.

- El panel guarda solo en el navegador (modo demo). Para un cliente real hace falta conectar Supabase (`supabase/` y `.env.example`).
- El WhatsApp de ejemplo (593 y solo ceros) no existe: la web muestra el mensaje y no abre un chat.
- Fotos de Unsplash, con sus créditos en `/creditos/`.

## Documentos
- [Diseño](DESIGN.md) · [Cómo venderla](VENTA.md) · [Guía del dueño](docs/GUIA-DEL-DUENO.md) · [Instalar para un cliente](docs/INSTALAR-CLIENTE.md) · [Capturas](docs/screenshots/)

![Portada](docs/screenshots/portada-1440.webp)
