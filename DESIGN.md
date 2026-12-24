# Diseño de Tres Pisos

## Idea
**El helado es un edificio.** Se arma como se sube en ascensor: planta baja (cono, barquillo o vaso), pisos 1, 2 y 3 (sabores) y azotea (toppings). La portada es la fachada: cada piso toma el color del sabor que lleva.

**La interacción que se recuerda:** eliges un sabor, la bola cae sobre las otras, se aplasta un poco y la pared de ese piso cambia de color.

La idea sigue en toda la web: las combinaciones son una cuadra de edificios con distinta altura, el precio depende de los pisos y el mensaje de WhatsApp se lee piso por piso.

## Colores
| Nombre | Valor | Uso |
|---|---|---|
| Cielo | `#cfe7ee` | Azotea, encabezado, la cuadra |
| Papel | `#fbfdfc` | Fondo y losas entre pisos |
| Tinta | `#2b1420` | Texto, botones secundarios, pie |
| Guinda | `#b81d3b` | Agregar al pedido, piso elegido, promo |
| Vereda | `#efe4d6` | Planta baja |

El color fuerte lo ponen los sabores. La pared se calcula en `wallOf()` (`src/lib/rules.ts`): aclara el color del sabor hasta que el texto se lea bien. Así el dueño puede elegir cualquier color sin dañar el contraste.

## La bola
Hay **una sola foto de bola**, en grises, que la web tiñe con el color del sabor. Encima puede llevar semillas o trozos. Un sabor nuevo no necesita foto: solo un color.

## Letras
- **Shrikhand** para nombres, títulos y precios: gorda e inclinada, como rótulo de heladería.
- **Albert Sans Variable** para leer.

## Reglas
- Todo el helado se mide con `--b`, el alto de un piso, para que la bola siempre calce con su pared.
- Losas blancas de 6 px entre pisos. Botones redondos solo en el ascensor; los demás, en píldora.
- Fotos recortadas y reales. Nada de helados dibujados.
- Textos cortos con datos: de dónde viene la fruta, si lleva leche, cuánto cuesta.

## Movimiento
| Qué | Cuándo | Duración |
|---|---|---|
| Se pintan los pisos y caen las bolas | Una vez, al entrar | Hasta 1,4 s |
| Cae la bola y se aplasta | Al elegir sabor | 620 ms |
| La pared cambia de color | Al elegir sabor | 420 ms |
| La fila se pinta | Al pasar el mouse por un sabor | 400 ms |

Con "reducir movimiento" nada cae ni se desplaza: los cambios son un fundido de 150 ms.

## Accesibilidad
Contraste medido sobre los píxeles ya pintados: AA en 320, 768 y 1440 px y en el panel. El helado se arma completo con teclado y cada sabor agregado se anuncia. Los agotados dicen "Agotado", no dependen del color. En celulares altos el helado queda a la vista mientras se eligen los sabores.
