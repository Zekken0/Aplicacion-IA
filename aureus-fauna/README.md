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

69 especies en `modelos/<id>.glb`, con esqueleto y animaciones. La lista completa está en `modelos/catalogo.json` y las miniaturas (capturas del visor) en `modelos/mini/`.

**Aves (27):** Águila real (*Aquila chrysaetos*), Águila arpía (*Harpia harpyja*), Halcón peregrino (*Falco peregrinus*), Cóndor andino (*Vultur gryphus*), Búho real (*Bubo bubo*), Lechuza común (*Tyto alba*), Albatros errante (*Diomedea exulans*), Gaviota argéntea (*Larus argentatus*), Pelícano pardo (*Pelecanus occidentalis*), Fragata (*Fregata magnificens*), Flamenco (*Phoenicopterus roseus*), Garza azulada (*Ardea herodias*), Ánade real (*Anas platyrhynchos*), Cisne (*Cygnus olor*), Pingüino rey (*Aptenodytes patagonicus*), Paloma bravía (*Columba livia*), Guacamayo rojo (*Ara macao*), Tucán pico iris (*Ramphastos sulfuratus*), Ave del paraíso (*Paradisaea raggiana*), Colibrí garganta rubí (*Archilochus colubris*), Vencejo común (*Apus apus*), Golondrina (*Hirundo rustica*), Cuervo (*Corvus corax*), Gorrión común (*Passer domesticus*), Pavo real (*Pavo cristatus*), Martín pescador (*Alcedo atthis*), Picamaderos norteamericano (*Dryocopus pileatus*).

**Peces (35):** Atún aleta amarilla (*Thunnus albacares*), Pez vela (*Istiophorus platypterus*), Pez espada (*Xiphias gladius*), Dorado (mahi-mahi) (*Coryphaena hippurus*), Barracuda (*Sphyraena barracuda*), Caballa (*Scomber scombrus*), Salmón atlántico (*Salmo salar*), Trucha arcoíris (*Oncorhynchus mykiss*), Carpa común (*Cyprinus carpio*), Carpa koi (*Cyprinus rubrofuscus*), Pez dorado (*Carassius auratus*), Lucio (*Esox lucius*), Lobina negra (*Micropterus salmoides*), Perca (*Perca fluviatilis*), Piraña roja (*Pygocentrus nattereri*), Pez ángel (escalar) (*Pterophyllum scalare*), Betta (*Betta splendens*), Pez payaso (*Amphiprion ocellaris*), Pez ángel emperador (*Pomacanthus imperator*), Cirujano azul (*Paracanthurus hepatus*), Cirujano amarillo (*Zebrasoma flavescens*), Pez león (*Pterois volitans*), Ballesta payaso (*Balistoides conspicillum*), Pez erizo (*Diodon hystrix*), Pez cofre amarillo (*Ostracion cubicum*), Pez luna (*Mola mola*), Morena gigante (*Gymnothorax javanicus*), Anguila europea (*Anguilla anguilla*), Pargo rojo (*Lutjanus campechanus*), Siluro (*Silurus glanis*), Bacalao (*Gadus morhua*), Arapaima (*Arapaima gigas*), Tetra neón (*Paracheirodon innesi*), Pez disco (*Symphysodon aequifasciatus*), Caballito de mar (*Hippocampus kuda*).

**Tiburones (4):** Tiburón blanco (*Carcharodon carcharias*), Tiburón azul (*Prionace glauca*), Tiburón martillo (*Sphyrna lewini*), Tiburón ballena (*Rhincodon typus*).

**Rayas (3):** Mantarraya gigante (*Mobula birostris*), Raya águila (*Aetobatus narinari*), Raya látigo (*Hypanus americanus*).

Las aves tienen `planear` y `aletear`; los peces y el pingüino, `nadar`. El plumaje usa textura con recorte transparente, que bob v1.3 no representa.

`visor.html` los muestra en 3D. Necesita internet (three.js) y un servidor local:

    python -m http.server --directory aureus-fauna

y abrir `http://localhost:8000/visor.html`.

## Aplicación de escritorio

`app/` es el visor como programa de Windows (Electron): funciona sin internet y exporta a Godot 4 y Unity.

    cd aureus-fauna/app
    npm install
    npm start            # abrir sin instalar
    npm test             # exportador y validez glTF de todos los modelos
    npm run windows      # instalador en app/dist (desde Linux necesita Wine de 32 y 64 bits)

Para incluir animales nuevos basta con que estén en `modelos/`, en `catalogo.json` y en `modelos/mini/`, y volver a construir.

**Godot 4.** Escribe `aureus_fauna/<id>.tscn` (animal ya animado) y `aureus_fauna/modelos/<id>.glb`. Las animaciones van en bucle. Los colores por vértice se guardan en sRGB y `importar.gd` lo indica al importar, para que Forward+ y Compatibility se vean igual. La carpeta debe quedar en la raíz del proyecto. No se sobrescriben los `.tscn` que ya existan.

**Unity 2020.3 o posterior.** Escribe `Assets/AureusFauna/Modelos/<id>.glb` y un script de editor que crea un prefab animado por modelo en `Assets/AureusFauna/Prefabs`. Necesita glTFast (`com.unity.cloud.gltfast` 6.2.0); la app puede añadirlo a `Packages/manifest.json` y deja una copia `.copia`.

Probado: importación de las 69 especies en Godot 4.3, dibujo de seis en Forward+ y Compatibility, e instalación silenciosa en Wine. El script de Unity solo está compilado contra las librerías de Unity 2021.1; falta abrirlo en un Unity real. El programa instalado falta abrirlo en un Windows real.

## Generador

`generador/` construye los modelos con Python (numpy, scipy, pillow). `comun.py` son las herramientas compartidas; `ojos.py`, los ojos de los peces; `aguila.py` y `atun.py` son los dos primeros modelos; `aves.py` y `peces.py` generan los demás a partir de una ficha por especie. Para añadir una, se copia una ficha en `fichas()`, se exporta y se guarda su miniatura en `modelos/mini/<id>.webp`.

    python aureus-fauna/generador/exportar.py            # todos
    python aureus-fauna/generador/exportar.py aguila     # uno

Coincidencia con la silueta de referencia (área común / área total): atún 0,93 de perfil; águila 0,88 en planta (aproximada: no descuenta los bordes transparentes de las plumas).

En las demás especies no se ha medido esa coincidencia. Las aves toman pico, ala, cola y peso de `datos/aves_avonet.csv`, con ajustes a mano en algunas; las formas de los peces están hechas a ojo, con las medidas y fotos como guía.

Son estimaciones, no medidas: la envergadura, el tronco y el cuello de las aves, la posición de las articulaciones del ala, los ángulos del aleteo y los colores (elegidos a partir de fotos).

## Estilos

El primero es el realista. Pendientes: anime, toon y estilizado.
