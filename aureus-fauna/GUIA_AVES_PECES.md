# Guía para modelar aves y peces

Cada dato lleva su fuente. Lo que no encontré está en "Huecos", sin rellenar con suposiciones.

## Archivos

| Archivo | Contenido |
|---|---|
| `datos/aves_avonet.csv` | 28 aves: pico, tarso, ala, cola (mm) y masa (g) |
| `datos/peces.csv` | 31 peces óseos: alto, ancho, cabeza, boca y pedúnculo como fracción del largo estándar (SL, sin la aleta caudal), más proporciones de FISHMORPH |
| `referencias/aves/`, `referencias/peces/` | Fotos y siluetas. Las siluetas terminan en `_sN.png` |
| `referencias/fuentes_aves_peces.json` | Autor, licencia, enlace y especie real de cada imagen |
| `referencias/hoja_aves.jpg`, `hoja_peces.jpg` | Todo de un vistazo |

El nombre del archivo es la especie buscada. En algunas fotos la especie real es un pariente cercano; manda el JSON.

## Aves

### Plumas de vuelo
- **Primarias** (mano): de 9 a 11 en la mayoría de no paseriformes, normalmente 10 en paseriformes, 12 en flamencos y cigüeñas, 16 en el avestruz. [1]
- **Secundarias** (antebrazo): de 6 en colibríes a 40 en algunos albatros. [1]
- **Terciarias** (brazo): 3 o 4. [2]
- **Timoneras** (cola): 12 en la gran mayoría, en 6 pares. [1]
- **Coberteras**: tapan la base de las plumas de vuelo. **Álula**: grupo pequeño en el doblez del ala. [2]

### Tipos de ala

| Tipo | Forma | Ejemplos |
|---|---|---|
| Elíptica | corta y redondeada; alargamiento 4,5 a 6 en paseriformes [3] | gorrión, cuervo |
| Alta velocidad | estrecha y puntiaguda | halcón, vencejo, colibrí |
| Gran alargamiento | muy larga y fina; hasta 15 en albatros, unas 8 en gaviotas [3] | albatros, fragata |
| Ranurada | ancha, con primarias separadas como dedos; 6 a 7 en rapaces [3] | águila, cóndor |

El **índice mano-ala** de AVONET mide lo puntiaguda que es: vencejo 71,6; albatros 66,7; halcón 52,2; águila real 36,7; gorrión 27,3; tucán 14,8. [4]

### Frecuencia de aleteo
Fórmula de Pennycuick (1990) [5], en unidades SI:

    f = 1.08 · m^(1/3) · g^(1/2) · b^(-1) · S^(-1/4) · rho^(-1/3)

`m` masa, `b` envergadura, `S` superficie alar, `rho` densidad del aire. Comprobación con valores aproximados de un albatros viajero (8,5 kg, 3 m, 0,6 m²): 2,44 Hz, frente a unos 2,49 Hz medidos [6]. No vale para el vuelo cernido del colibrí.

`wing_length` de AVONET es el ala plegada (muñeca a punta), **no** la media envergadura.

## Peces

### Forma del cuerpo

| Forma | Alto/SL | Ancho/SL | Ejemplo medido [7] |
|---|---|---|---|
| Fusiforme | 0,28 | 0,19 | atún aleta amarilla |
| Alargada | 0,15 | 0,11 | barracuda |
| Comprimida | 0,61 | 0,17 | cirujano amarillo |
| Muy alta | 0,91 | 0,17 | pez ángel (escalar) |
| Anguiliforme | 0,07 | 0,05 | anguila europea |
| Caja o globo | 0,41 | 0,43 | pez cofre |

Las secciones del cuerpo son elipses con el alto y el ancho de la tabla; el perfil lateral sale de la silueta.

### Aleta caudal
Lunada (atún), ahorquillada (nadadores activos), truncada o redondeada (maniobra), heterocerca (tiburones: lóbulo superior mayor). [8]

### Natación
Onda que recorre el cuerpo, con `x` de 0 (hocico) a 1 (cola) y `L` el largo:

    y(x,t) = A(x) · L · sin(2·pi·(x/lambda - f·t))
    A(x)   = 0.02 - 0.0825·x + 0.1625·x²

- La envolvente `A` es el polinomio que pasa por los valores publicados para el carbonero: 0,02 en la cabeza, 0,01 en x=0,2 y 0,10 en la cola. [9]
- Concuerda con el estudio de 44 especies: amplitud de extremo a extremo mediana de 0,03 L en la cabeza y 0,18 L en la cola. [10]
- Longitud de onda `lambda`, en largos de cuerpo: anguila 0,58; trucha 1,00; caballa 0,96; atún 1,17. [10]
- Nadar más rápido es mover la cola con más frecuencia, no con más amplitud. [10]

Otros modos: aletas pectorales (lábridos), dorsal y anal (ballesta), ondulación de pectorales (rayas) y aleteo con menos de una onda por aleta (manta). [11]

### Tiburones y rayas
- **Tiburón azul**: primera dorsal 5,6 a 7,6 % del largo total, muy por detrás de las pectorales; segunda dorsal 2,1 a 3,1 % [12]; hocico a boca 7 a 10 %; pectoral tan larga como la distancia del hocico a la quinta branquia [13]. Azul índigo arriba, azul vivo a los lados, blanco abajo.
- **Tiburón blanco**: robusto, hocico cónico corto, primera dorsal triangular grande, lóbulos de la cola casi iguales, quilla lateral. [14]
- **Martillo común**: borde frontal con una muesca central y dos a cada lado; ojos en los extremos. [15]
- **Manta gigante**: pectorales triangulares, aletas cefálicas, cola de látigo; dorso oscuro con dos zonas blancas separadas por una "T", vientre blanco. [16]

## Cómo construir cada modelo
1. Trazar el perfil desde la silueta y escalar con la tabla de medidas.
2. Aves: cuerpo, pico y patas; después plumas una a una por grupo, sobre huesos de brazo, antebrazo y mano.
3. Peces: cuerpo por secciones elípticas, aletas finas con radios, ojos y boca, y cadena de huesos para la onda.
4. Color y patrón según las fotos.
5. Comparar el modelo de lado con la silueta antes de darlo por bueno.

## Huecos
- Pez vela: sin medidas en FishShapes ni en FISHMORPH.
- Carpín dorado y pez cofre: el alto y ancho son de un pariente, indicado en la columna `nota`.
- Tiburón blanco, martillo, ballena y rayas: no encontré tabla de proporciones; hay siluetas de todos menos la raya látigo.
- Envergadura y superficie alar por especie: faltan, y la fórmula de aleteo las necesita.
- Largo de húmero, cúbito y mano por especie: falta.
- Siluetas ausentes: arpía, ave del paraíso, avestruz, pavo real, pez vela, piraña, cirujanos, caballito, ballesta, cofre, morena, pargo, betta y raya látigo.
- Fotos ausentes: paloma, lucio, escalar y betta.

## Fuentes y licencias
1. [Wikipedia: Flight feather](https://en.wikipedia.org/wiki/Flight_feather)
2. [USFWS Feather Atlas](https://www.fws.gov/lab/featheratlas/glossary.html) y [Universidad de Puget Sound](https://www.pugetsound.edu/puget-sound-museum-natural-history/biodiversity-resources/birds/glossary-avian-external-anatomy)
3. [Canadian Encyclopedia: Bird Flight](https://thecanadianencyclopedia.ca/en/article/bird-flight)
4. Tobias et al. (2022), AVONET, *Ecology Letters* 25:581-597. [Datos](https://figshare.com/articles/dataset/AVONET_morphological_ecological_and_geographical_data_for_all_birds_Tobias_et_al_2021_Ecology_Letters_/16586228). CC BY 4.0 según la ficha del artículo; figshare no muestra licencia.
5. [Pennycuick (1990)](https://cob.silverchair.com/jeb/article/150/1/171/5695/Predicting-Wingbeat-Frequency-and-Wavelength-of) (fórmula tomada del resumen)
6. Pennycuick (1996), *J Exp Biol* 199:1613 (dato tomado del buscador; el artículo no se pudo abrir)
7. Price et al. (2022), [FishShapes v1](https://zenodo.org/records/6642650), CC0. Proporciones FISHMORPH: Brosse et al. (2021), [datos](https://rodare.hzdr.de/record/1316), CC BY 4.0.
8. [Universidad de Hawái](https://manoa.hawaii.edu/exploringourfluidearth/biological/fish/structure-and-function-fish)
9. [arXiv 1912.09646](https://arxiv.org/pdf/1912.09646) y [arXiv 1812.02410](https://arxiv.org/pdf/1812.02410) (valores tomados del buscador, que no aclara cuál de los trabajos los da)
10. Di Santo et al. (2021), [PNAS, doi 10.1073/pnas.2113206118](https://pubmed.ncbi.nlm.nih.gov/34853171/)
11. [Wikipedia: Batoid locomotion](https://en.wikipedia.org/wiki/Batoid_locomotion), [Fish locomotion](https://en.wikipedia.org/wiki/Fish_locomotion)
12. [Western Atlantic Fish](http://watlfish.com/species/carcharhinidae/prionace-glauca/)
13. [Fishes of Australia](https://fishesofaustralia.net.au/home/species/1964)
14. [Wikipedia: Great white shark](https://en.wikipedia.org/wiki/Great_white_shark)
15. [Wikipedia: Scalloped hammerhead](https://en.wikipedia.org/wiki/Scalloped_hammerhead)
16. [Wikipedia: Giant oceanic manta ray](https://en.wikipedia.org/wiki/Giant_oceanic_manta_ray)

Fotos: [iNaturalist](https://www.inaturalist.org) (CC0 o CC BY). Siluetas: [PhyloPic](https://www.phylopic.org) (sin las de uso no comercial). Al publicar, hay que dar crédito a los autores de las CC BY.

Los escaneos 3D de [oVert/MorphoSource](https://www.floridamuseum.ufl.edu/overt) tienen esqueletos reales, pero su licencia general es no comercial, así que solo sirven para mirar.
