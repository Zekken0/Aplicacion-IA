# Iconos de objetos: instrucciones para generarlos con Gemini

Estilo común (cópialo al principio de cada petición):

> Icono de inventario para un RPG de fantasía medieval oscura, pintura digital detallada,
> objeto único centrado y completo, vista frontal ligeramente en 3/4, iluminación cálida
> desde arriba a la izquierda, fondo marrón muy oscuro con viñeta y pequeñas motas de luz
> doradas, marco cuadrado de piedra oscura con esquinas de bronce ornamentadas, formato
> cuadrado 1:1, sin texto, sin manos ni personajes.

Brillo según rareza (añádelo al final):
- Común: "sin aura, aspecto gastado y sucio, pocas motas de luz".
- Poco común: "aspecto limpio, un leve brillo verde muy sutil alrededor".
- Raro: "ribetes dorados, una gema azul, leve resplandor azul alrededor y algunos destellos".
- Épico: "aura púrpura intensa alrededor del objeto, runas púrpura brillantes, destellos violetas".
- Ultra rara: "aura dorada y carmesí, rayos de luz detrás, brasas y llamas".

Objetos que faltan:
| Archivo | Descripción |
|---|---|
| espada_viajero.png | Espada larga sencilla de hierro mellado, guarda recta simple, empuñadura de cuero gastado, pomo redondo. Común. Diagonal, punta arriba a la derecha. |
| hoja_bandido.png | Espada corta y ancha de acero, guarda de bronce curvada, empuñadura de cuero oscuro, pequeña gema verde en el pomo. Poco común. Diagonal. |
| estoque_duelista.png | Estoque de hoja muy fina y larga, guarda de lazo plateada con taza, empuñadura azul oscuro, gema azul en el pomo. Raro. Diagonal. |
| mandoble_verdugo.png | Mandoble enorme de verdugo, hoja ancha de punta roma con un agujero cerca del extremo, manchas de sangre seca, runas púrpura grabadas, guarda negra. Épico. Diagonal. |
| hoja_susurros.png | Espada maldita de hoja ondulada morada oscura con ojos abiertos en la hoja, guarda con cuernos, pomo de hueso. Épico. Diagonal. |
| yelmo_cuervo.png | Yelmo de acero con visera en forma de pico de cuervo apuntando hacia abajo, remaches de bronce, pequeña gema verde en la frente. Poco común. |
| yelmo_vigia.png | Yelmo cerrado de caballero (gran yelmo) con rendija para los ojos, cresta azul oscuro, ribete dorado y un cuervo grabado en la frente, gema azul. Raro. |
| guanteletes_herrero.png | Un guantelete de placas de acero con dedos articulados, puño de cuero marrón con correa de bronce, hollín de forja. Poco común. |
| paves_cripta.png | Pavés alto de piedra y hierro negro, parte superior redondeada, calavera con ojos púrpura y huesos cruzados, arañazos de uñas, runas púrpura brillantes. Épico. |

Después: pásale las imágenes a Claude (o ponlas en `assets/ui/items/` con ese nombre). El marco
se recorta solo; la casilla del inventario ya dibuja el borde del color de la rareza.

## Plantillas por clase (para cualquier objeto nuevo)

Petición = estilo común + plantilla de la clase (rellenando los corchetes) + brillo de la rareza.

- **Espada corta:** "Espada corta y ancha de [material], hoja de unos dos palmos, guarda [forma], empuñadura de [material], pomo [forma]. En diagonal, punta arriba a la derecha, objeto completo."
- **Espada larga:** "Espada larga recta de [material], hoja con vaceo central, guarda en cruz [detalle], empuñadura de [material] para una mano, pomo [forma]. En diagonal, punta arriba a la derecha."
- **Mandoble:** "Mandoble enorme de dos manos de [material], hoja muy ancha y larga, guarda amplia [detalle], empuñadura larga envuelta en [material], pomo pesado. En diagonal, ocupando casi todo el cuadro."
- **Estoque:** "Estoque de hoja muy fina y larga de [material], guarda de lazo con taza [detalle], empuñadura de [material], pomo [forma]. En diagonal."
- **Hoja maldita:** "Espada maldita de [material oscuro], hoja [ondulada/dentada/agrietada] con [rasgo siniestro: ojos, venas brillantes, bocas, cadenas], guarda con [cuernos/garras], pomo de [hueso/gema]. En diagonal, con humo o energía saliendo de la hoja."
- **Yelmo:** "Yelmo de [material] visto de frente en 3/4, [tipo: abierto/cerrado/con visera], [detalle: cresta, cuernos, grabado], remaches de [metal]."
- **Coraza:** "Coraza de [placas/malla/cuero] sin cuerpo dentro, de frente en 3/4, hombreras de [material], ribetes de [metal], [emblema grabado], correas y hebillas de cuero."
- **Guantes:** "Un solo guantelete de [material], dedos articulados, puño de [material] con [correa/ribete], visto de frente en 3/4."
- **Botas:** "Una sola bota de [material] vista de lado en 3/4, caña [alta/media], correas y hebillas de [metal], puntera [detalle]."
- **Escudo:** "Escudo [forma: de cometa, redondo, pavés, triangular] de [madera/hierro/piedra], [refuerzos o bordes], emblema de [motivo] en el centro, visto de frente en 3/4."
- **Consumible:** "Frasco de cristal [forma] con líquido [color] brillante, tapón de corcho, adornos de [metal], burbujas y reflejos."
- **Encantamiento:** "Runa mágica flotante tallada en [piedra/gema/hueso] con un símbolo de [efecto: gota de sangre, copo de escarcha, ojo, espinas, ala, puño], brillando en [color]."

Colores de los encantamientos: sangrado rojo, escarcha azul hielo, robo de vida carmesí,
espinas verde oscuro, velocidad blanco plateado, crítico dorado, armadura gris acero.
