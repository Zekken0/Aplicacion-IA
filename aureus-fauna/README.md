# Aureus Fauna

- `criaturas.json`: las 24 especies del catálogo de la beta v0.2 (extraídas de `criaturas.db`).
- `modelos/lobo_aureo.pipe`: prototipo del lobo para bob. `--set anim=1` activa la caminata, `--set cam=1` la vista lateral.
- `modelos/lobo_aureo.glb`: modelo con esqueleto y caminata. El pelaje solo aparece en los renders de bob, no en el GLB.
- `referencias/`: fotos de iNaturalist con licencia CC0 o CC BY, reducidas a 640 px. Autor, licencia y enlace en `fuentes.json`.

## bob

[bob v1.3](https://github.com/Bndrwe/bob/releases/tag/v1.3) (MIT) no se incluye en el repo. Descarga el binario de tu sistema y comprueba su `SHA256SUMS`.

    bob eval --render lobo.png lobo_aureo.pipe
    bob eval --set anim=1 --out lobo.glb lobo_aureo.pipe

## Aves y peces

Investigación, medidas y referencias en [GUIA_AVES_PECES.md](GUIA_AVES_PECES.md).

## Modelos hechos

120 animales en `modelos/<id>.glb`, con esqueleto y animaciones. La lista completa está en `modelos/catalogo.json` y las miniaturas (capturas del visor) en `modelos/mini/`.

**Aves (27):** Águila real (*Aquila chrysaetos*), Águila arpía (*Harpia harpyja*), Halcón peregrino (*Falco peregrinus*), Cóndor andino (*Vultur gryphus*), Búho real (*Bubo bubo*), Lechuza común (*Tyto alba*), Albatros errante (*Diomedea exulans*), Gaviota argéntea (*Larus argentatus*), Pelícano pardo (*Pelecanus occidentalis*), Fragata (*Fregata magnificens*), Flamenco (*Phoenicopterus roseus*), Garza azulada (*Ardea herodias*), Ánade real (*Anas platyrhynchos*), Cisne (*Cygnus olor*), Pingüino rey (*Aptenodytes patagonicus*), Paloma bravía (*Columba livia*), Guacamayo rojo (*Ara macao*), Tucán pico iris (*Ramphastos sulfuratus*), Ave del paraíso (*Paradisaea raggiana*), Colibrí garganta rubí (*Archilochus colubris*), Vencejo común (*Apus apus*), Golondrina (*Hirundo rustica*), Cuervo (*Corvus corax*), Gorrión común (*Passer domesticus*), Pavo real (*Pavo cristatus*), Martín pescador (*Alcedo atthis*), Picamaderos norteamericano (*Dryocopus pileatus*).

**Peces (35):** Atún aleta amarilla (*Thunnus albacares*), Pez vela (*Istiophorus platypterus*), Pez espada (*Xiphias gladius*), Dorado (mahi-mahi) (*Coryphaena hippurus*), Barracuda (*Sphyraena barracuda*), Caballa (*Scomber scombrus*), Salmón atlántico (*Salmo salar*), Trucha arcoíris (*Oncorhynchus mykiss*), Carpa común (*Cyprinus carpio*), Carpa koi (*Cyprinus rubrofuscus*), Pez dorado (*Carassius auratus*), Lucio (*Esox lucius*), Lobina negra (*Micropterus salmoides*), Perca (*Perca fluviatilis*), Piraña roja (*Pygocentrus nattereri*), Pez ángel (escalar) (*Pterophyllum scalare*), Betta (*Betta splendens*), Pez payaso (*Amphiprion ocellaris*), Pez ángel emperador (*Pomacanthus imperator*), Cirujano azul (*Paracanthurus hepatus*), Cirujano amarillo (*Zebrasoma flavescens*), Pez león (*Pterois volitans*), Ballesta payaso (*Balistoides conspicillum*), Pez erizo (*Diodon hystrix*), Pez cofre amarillo (*Ostracion cubicum*), Pez luna (*Mola mola*), Morena gigante (*Gymnothorax javanicus*), Anguila europea (*Anguilla anguilla*), Pargo rojo (*Lutjanus campechanus*), Siluro (*Silurus glanis*), Bacalao (*Gadus morhua*), Arapaima (*Arapaima gigas*), Tetra neón (*Paracheirodon innesi*), Pez disco (*Symphysodon aequifasciatus*), Caballito de mar (*Hippocampus kuda*).

**Tiburones (4):** Tiburón blanco (*Carcharodon carcharias*), Tiburón azul (*Prionace glauca*), Tiburón martillo (*Sphyrna lewini*), Tiburón ballena (*Rhincodon typus*).

**Rayas (3):** Mantarraya gigante (*Mobula birostris*), Raya águila (*Aetobatus narinari*), Raya látigo (*Hypanus americanus*).

**Terrestres y más aves (51):** ver la tabla de créditos.

Las aves generadas tienen `planear` y `aletear`; los peces y el pingüino, `nadar`. El plumaje usa textura con recorte transparente, que bob v1.3 no representa.

`visor.html` los muestra en 3D. Necesita internet (three.js) y un servidor local:

    python -m http.server --directory aureus-fauna

y abrir `http://localhost:8000/visor.html`.

**Versiones ligeras:** `modelos/ligeros/` tiene el águila real, los lobos, el coyote y los zorros con un 60-70 % menos de triángulos, texturas de 512 y el mismo esqueleto y animaciones. La app los usa si se marca «Versión ligera» al exportar.

**Estilo anime:** `modelos/anime/` tiene los 120 animales con colores planos, ojos dibujados y contorno, hechos con `generador/anime.py` (`python anime.py [id...]`). Conservan las animaciones. El contorno va dentro del modelo; la sombra en dos tonos la ponen el visor, `importar.gd` en Godot y `AureusAnime.shader` en Unity.

**Miniaturas:** la galería usa `modelos/minis.webp` y `modelos/minis_anime.webp`, una sola imagen por estilo en el orden del catálogo. Si cambia el catálogo hay que rehacerlas con `generador/minis.py`.

**Galería web:** el artefacto admite 256 MB, así que lleva copias comprimidas (meshopt y WebP) hechas con `generador/galeria.mjs`. La app usa siempre los originales.

## Créditos y licencias

77 animales parten de modelos de Sketchfab. Los demás son propios. Todos se modificaron: escala, orientación, nombres de las animaciones y optimización; las variantes cambian además forma y colores. El chital y los carneros usan el esqueleto y las animaciones del uapití.

| Modelo original | Autor | Licencia | Animales que salen de él |
|---|---|---|---|
| [GOOSE - Realistic 3D Model (DEMO FREE)](https://sketchfab.com/3d-models/goose-realistic-3d-model-demo-free-0f5568c57ed84f02a5cc790ba16f5abc) | [WildMesh 3D](https://sketchfab.com/WildMesh_3D) | CC-BY-NC-4.0 | Ganso común, Ganso doméstico, Ganso de Canadá, Cisne mudo, Pato azulón, Pata azulona, Patito |
| [Chicken Rig](https://sketchfab.com/3d-models/chicken-rig-b92464211274439b955700e3aa5c321f) | [FourthGreen](https://sketchfab.com/FourthGreen) | CC-BY-NC-4.0 | Gallina, Gallina blanca, Gallo |
| [Gray Wolf (Northwestern Wolf) Rigged, Animated](https://sketchfab.com/3d-models/gray-wolf-northwestern-wolf-rigged-animated-747ff8f2e4ca4a4c8df2ae315db97c7b) | [Animal Animator](https://sketchfab.com/animalanimator) | CC-BY-4.0 | Lobo gris, Lobo ártico, Lobo negro, Coyote, Zorro rojo, Zorro ártico |
| [Animated-cow](https://sketchfab.com/3d-models/animated-cow-a47ed54e35fc4dbfadeadde68219cb70) | [emptypen2477](https://sketchfab.com/emptypen2477) | CC-BY-4.0 | Vaca, Vaca frisona, Toro angus, Vaca jersey, Ternero |
| [Chital Deer Animal 3d model free](https://sketchfab.com/3d-models/chital-deer-animal-3d-model-free-12c72c7048c44a428092442b2f8b0713) | [iRahulRajput](https://sketchfab.com/rt699448) | CC-BY-4.0 | Chital hembra, Chital macho, Cervatillo, Corzo hembra |
| [Low poly Realistic Woolly Ram 3d model free](https://sketchfab.com/3d-models/low-poly-realistic-woolly-ram-3d-model-free-519b1325eb774a7fbe3402e207093759) | [iRahulRajput](https://sketchfab.com/rt699448) | CC-BY-4.0 | Carnero, Muflón, Carnero blanco, Carnero negro, Oveja, Oveja negra |
| [Low poly Realistic Rat 3d model free](https://sketchfab.com/3d-models/low-poly-realistic-rat-3d-model-free-a1d7eabc3d704e5e929d695904bd8f42) | [iRahulRajput](https://sketchfab.com/rt699448) | CC-BY-4.0 | Rata parda, Rata blanca, Ratón gris |
| [Realistic Animated Elk 3D Model](https://sketchfab.com/3d-models/realistic-animated-elk-3d-model-787834f9caa2474d9f1814b807c072d7) | [WildMesh 3D](https://sketchfab.com/WildMesh_3D) | CC-BY-4.0 | Uapití, Ciervo rojo, Cierva, Venado de cola blanca, Alce, Reno |
| [PolarBear - Stylized 3D Model](https://sketchfab.com/3d-models/polarbear-stylized-3d-model-b1b05b2e6f9d43dd95408c4241609a9b) | [AnimalMesh 3D](https://sketchfab.com/AnimalMesh) | CC-BY-NC-4.0 | Oso polar, Oso pardo, Oso negro, Panda gigante, Osezno pardo |
| [лошадь horse](https://sketchfab.com/3d-models/horse-6b16309d6dfc4ed1978e1748ebcf4530) | [victory_mirosya](https://sketchfab.com/victory_mirosya) | CC-BY-4.0 | Caballo alazán, Caballo negro, Caballo blanco, Potro |
| [Dog](https://sketchfab.com/3d-models/dog-a89b49b3d9c647a8805d8d5287f47f48) | [Yury Misiyuk](https://sketchfab.com/Tim0) | CC-BY-4.0 | Labrador, Labrador negro, Perro pastor, Cachorro de labrador |
| [3d modelling my cat: Fripouille](https://sketchfab.com/3d-models/3d-modelling-my-cat-fripouille-0ab14bf98e754f8d90fe1bf1c84ca66c) | [guillaume bolis](https://sketchfab.com/guillaume.bolis.neko) | CC-BY-4.0 | Gato naranja, Gato negro, Gato gris atigrado, Gatito |
| [Pig](https://sketchfab.com/3d-models/pig-041ea96fc6ae4839bf9ce16f8ea4ad68) | [hendrikReyneke](https://sketchfab.com/hendrikReyneke) | CC-BY-4.0 | Cerdo, Lechón |
| [Rabbit Rigged](https://sketchfab.com/3d-models/rabbit-rigged-e7213589744d436b9d96e2dbb31198a5) | [FourthGreen](https://sketchfab.com/FourthGreen) | CC-BY-4.0 | Conejo, Conejo blanco, Conejo gris |
| [Free strong lioness - 4k](https://sketchfab.com/3d-models/free-strong-lioness-4k-84d56e6cfcf247cb8fe468312f371677) | [Pebegou](https://sketchfab.com/Pebegou) | CC-BY-4.0 | León, Leona, Cachorro de león, Tigre, Tigre blanco |
| [Elephant CYCLE](https://sketchfab.com/3d-models/elephant-cycle-50e17ba5c2dc4e3d9ed0effc7d2f9fd5) | [exegetpro](https://sketchfab.com/exegetpro) | CC-BY-4.0 | Elefante asiático, Cría de elefante |
| [Crocodile - Stylized 3D Model](https://sketchfab.com/3d-models/crocodile-stylized-3d-model-6e7084d2c1594f1c8a92711874fd2db1) | [AnimalMesh 3D](https://sketchfab.com/AnimalMesh) | CC-BY-NC-4.0 | Aligátor americano, Cocodrilo del Nilo, Aligátor blanco |
| [Frog Jump](https://sketchfab.com/3d-models/frog-jump-a3e1dfd0a6134060a0e23d5772edb42f) | [Rukh3D](https://sketchfab.com/rukh3d) | CC-BY-4.0 | Rana verde, Rana de ojos rojos, Rana dardo azul, Rana dardo dorada, Rana bermeja |

CC-BY-4.0 permite uso comercial nombrando al autor. **CC-BY-NC-4.0 no permite uso comercial**, y eso alcanza a sus variantes (12 animales). La app lo avisa al exportar y escribe `CREDITOS.txt` junto a los modelos.

## Aplicación de escritorio

`app/` es el visor como programa de Windows (Electron): funciona sin internet y exporta a Godot 4 y Unity.

    cd aureus-fauna/app
    npm install
    npm start            # abrir sin instalar
    npm test             # exportador y validez glTF de todos los modelos
    npm run windows      # instalador en app/dist (desde Linux necesita Wine de 32 y 64 bits)

Para incluir animales nuevos basta con que estén en `modelos/`, en `catalogo.json` y en las miniaturas, con su versión en `modelos/anime/`, y volver a construir.

**Godot 4.** Escribe `aureus_fauna/<id>.tscn` (animal ya animado) y `aureus_fauna/modelos/<id>.glb`. Las animaciones van en bucle, salvo las de una sola vez (campo `una` del catálogo: atacar, morir, saltar…). Los colores por vértice se guardan en sRGB y `importar.gd` lo indica al importar, para que Forward+ y Compatibility se vean igual. Los anime se llaman `<id>_anime`, así que pueden convivir con los realistas. En los peces y los anime se desactiva la simplificación automática (LOD), porque Godot les borraba las aletas. La carpeta debe quedar en la raíz del proyecto. No se sobrescriben los `.tscn` que ya existan.

**Unity 2020.3 o posterior.** Escribe `Assets/AureusFauna/Modelos/<id>.glb` y un script de editor que crea un prefab animado por modelo en `Assets/AureusFauna/Prefabs`. Necesita glTFast (`com.unity.cloud.gltfast` 6.2.0); la app puede añadirlo a `Packages/manifest.json` y deja una copia `.copia`. Los prefabs anime usan `AureusAnime.shader` (URP y render integrado; en HDRP se quedan los materiales originales).

Probado: importación de todos los animales en Godot 4.3, dibujo de seis en Forward+ y Compatibility, e instalación silenciosa en Wine. El script de Unity solo está compilado contra las librerías de Unity 2021.1; falta abrirlo en un Unity real. El programa instalado falta abrirlo en un Windows real.

## Generador

`generador/` construye los modelos con Python (numpy, scipy, pillow). `comun.py` son las herramientas compartidas; `ojos.py`, los ojos de los peces; `aguila.py` y `atun.py` son los dos primeros modelos; `aves.py` y `peces.py` generan los demás a partir de una ficha por especie. Para añadir una, se copia una ficha en `fichas()`, se exporta y se guarda su miniatura en `modelos/mini/<id>.webp`.

    python aureus-fauna/generador/exportar.py            # todos
    python aureus-fauna/generador/exportar.py aguila     # uno

Coincidencia con la silueta de referencia (área común / área total): atún 0,93 de perfil; águila 0,88 en planta (aproximada: no descuenta los bordes transparentes de las plumas).

En las demás especies no se ha medido esa coincidencia. Las aves toman pico, ala, cola y peso de `datos/aves_avonet.csv`, con ajustes a mano en algunas; las formas de los peces están hechas a ojo, con las medidas y fotos como guía.

Son estimaciones, no medidas: la envergadura, el tronco y el cuello de las aves, la posición de las articulaciones del ala, los ángulos del aleteo y los colores (elegidos a partir de fotos).

Modelos importados: `importar.py` lee los GLB originales (no incluidos; se descargan de la tabla de créditos y se guardan como `<id>.glb` en una carpeta), `adaptar.py` pone esqueleto y movimientos al chital, los carneros y la rata, y `variantes.py` crea los demás animales a partir de ellos. `glb.py` es el lector y escritor común.

    python aureus-fauna/generador/importar.py carpeta_originales
    python aureus-fauna/generador/adaptar.py carpeta_originales
    python aureus-fauna/generador/variantes.py [ids]

`ligeros.py` crea las versiones ligeras y las marca en el catálogo. Se ejecuta al final, después de cualquier cambio en esos animales.

## Estilos

El primero es el realista. Pendientes: anime, toon y estilizado.

## Aves que se posan y pajaritos

- `generador/posar.py --de=<carpeta con los modelos sin posar> [ids]` añade a las aves de `aves.py` y al águila el ala plegada, las patas y los movimientos `posado`, `acicalarse`, `dormir`, `beber`, `despegar` y `aterrizar`. Desde entonces su origen está en los pies. Se parte de la salida de `aves.py`, no de un modelo ya posado.
- `generador/pajarillo.py [ids]` hace desde cero petirrojo, gorrión, azulejo, mirlo y canario (realista, anime y versión lejana). Proporciones y colores tomados de fotos CC0 y CC-BY de iNaturalist; no contiene partes de otros modelos.
- `generador/conducta.py` se ejecuta después de cualquiera de los dos.

**Al publicar una versión:** `node app/huellas.js <carpeta>` con el `exportar.js`, `catalogo.json`, `voces.json` y `conducta.json` de esa versión. Así la siguiente sabe qué escenas de Godot no ha tocado el usuario y puede ponerlas al día.

## Animales de granja, mascotas, felinos y elefantes

`generador/nuevos.py CARPETA_DE_ORIGINALES [ids]` monta los modelos de la tabla (copias de Objaverse) con `traspaso.py`, que lleva los movimientos del uapití o del lobo a cualquier cuadrúpedo, sea cual sea su esqueleto. `pelajes.py` hace colores, rayas, melena, crines y crías; `conejo_gallina.py`, los movimientos del conejo y la gallina; `pollito.py`, el pollito, hecho desde cero. Antes de usar un modelo nuevo hay que mirar sus texturas: se descartaron dos porque eran copias sacadas de otros sitios.

`felinos.py` hace el andar, el trote y el galope de gatos, leones y tigres (no se copian del lobo). La piel del gato original viene torcida respecto a su esqueleto y con una articulación de más en el antebrazo: `endereza_gato` lo corrige. La melena está en `pelajes.melena`.

`generador/golpes.py [ids]` añade `herido` y `morir` a los animales que no los tienen, en todas sus versiones, sin tocar mallas ni texturas. Se ejecuta después de rehacer un modelo.

## Vida y zonas (Godot)

- `plantillas/cerebro.gd`: `herir`, `curar`, `morir`, `herir_cerca`, `apuntado`; señales `herido`, `murio`, `ataco`. La vida y el daño de cada especie están en `conducta.py` (`VIDA`).
- `plantillas/zona.gd` y `zonas/*.tscn`: zonas que se llenan solas según el bioma (`QUIEN`, `CRIAS`). El orden de los biomas tiene que ser el de `ZONAS` en `exportar.js`.
- En Unity estos animales funcionan con el comportamiento de la 1.7; la vida y las zonas todavía no están portadas.
