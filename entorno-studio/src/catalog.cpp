// Orden, categorias y descripciones de todos los estilos. La galeria los ensena en este orden.
#include "params.h"
#include <algorithm>
#include <stdexcept>

namespace {
struct Row { const char *name, *what, *when; int shape = 0; };
struct Group { const char* name; bool stylized; std::vector<Row> rows; };
enum { Ball, Knot, Cube, Plant, Gem };

const std::vector<Group> kSurface = {
	{"Metales", false, {
		{"Acero cepillado", "El pulido en una sola dirección estira el brillo. Ese detalle lo distingue al momento de un metal liso.", "Electrodomésticos, ascensores, armas modernas, maquinaria y paneles de ciencia ficción.", Knot},
		{"Cromo", "Metal casi sin rugosidad: hace de espejo. Toda su belleza viene de lo que refleja, así que necesita un cielo interesante.", "Detalles pequeños: parachoques, grifos, robots. En piezas grandes cansa.", Knot},
		{"Oro", "Un metal refleja con su propio color. Por eso el oro da reflejos dorados y no blancos.", "Tesoros, joyas, trofeos y adornos. Resalta lo valioso para el jugador.", Knot},
		{"Cobre con pátina", "Mezcla metal limpio con la capa verdosa que deja el tiempo. Cuenta una historia sin una sola palabra.", "Estatuas, tejados, tuberías steampunk y ruinas."},
		{"Metal oxidado", "Zonas de metal junto a óxido mate. El contraste entre lo que brilla y lo que no es lo que lo hace creíble.", "Mundos abandonados, barcos, fábricas, vehículos viejos."},
		{"Pintura de coche", "Tres capas: color, partículas metálicas y barniz encima. El barniz refleja nítido aunque la pintura sea mate.", "Vehículos, motos, cascos y robots nuevos."}}},
	{"Piedra y construcción", false, {
		{"Roca realista", "Mate, con relieve marcado y manchas. La variación evita que parezca plástico gris.", "Montañas, cuevas y acantilados. Es de los materiales que más usarás en exteriores."},
		{"Roca con musgo", "El musgo sale solo en lo que mira hacia arriba, así que puedes girar la misma roca y siempre queda bien.", "Bosques, ríos y ruinas. Integra la roca con el suelo verde."},
		{"Roca nevada", "Igual que el musgo, pero con nieve. Una sola roca te sirve para verano y para invierno.", "Alta montaña y zonas nevadas. Combínalo con los climas de nieve."},
		{"Adoquín", "Piezas irregulares con juntas hundidas, sin repetición visible.", "Calles medievales, plazas, muros y pozos.", Cube},
		{"Ladrillo", "Las juntas hundidas atrapan sombra y dan volumen sin añadir polígonos.", "Edificios, chimeneas, muros y mazmorras.", Cube},
		{"Hormigón", "Gris muy mate con grano fino. Casi no refleja: deja el protagonismo a lo demás.", "Ciudades, búnkeres, aparcamientos y puentes.", Cube},
		{"Mármol", "Vetas suaves y superficie pulida. Transmite lujo.", "Palacios, templos, columnas, suelos y estatuas."},
		{"Asfalto mojado", "El agua oscurece el color y lo vuelve reflectante. Las luces rebotan y la escena gana ambiente.", "Calles de noche o con lluvia. Perfecto junto a neones.", Cube},
		{"Cerámica esmaltada", "Barro bajo una capa vidriada muy brillante.", "Jarrones, azulejos, tazas y tejas."}}},
	{"Madera, tela y cuero", false, {
		{"Madera", "Anillos y fibra que siguen el tronco. Mate, porque la madera sin tratar no brilla.", "Vallas, cajas, cabañas, muelles y herramientas.", Cube},
		{"Madera barnizada", "La misma madera con barniz transparente: se ve la veta y, encima, un reflejo limpio.", "Muebles, instrumentos, barcos e interiores elegantes.", Cube},
		{"Cuero", "Poros irregulares y brillo a medias, más pulido donde se roza.", "Armaduras, cinturones, sofás, libros y sillas de montar."},
		{"Tela de algodón", "Hilos que se cruzan y nada de brillo. La pelusa aclara un poco los bordes.", "Ropa de diario, sacos, cortinas y tiendas de campaña."},
		{"Terciopelo", "Oscuro de frente y claro de lado: justo al revés que casi todo. Eso es la pelusa.", "Trajes reales, telones, cojines y sillones.", Knot},
		{"Seda", "Brillo suave y alargado que se desliza al moverse.", "Vestidos, pañuelos, banderas y sábanas elegantes.", Knot}}},
	{"Seres vivos y naturaleza", false, {
		{"Piel", "La luz entra, rebota en la carne y sale rojiza. Sin esto, las caras parecen de plástico.", "Personajes y criaturas realistas, sobre todo en primeros planos."},
		{"Hoja / planta", "Deja pasar la luz del sol y se mece con el viento.", "Hierba, árboles y arbustos.", Plant},
		{"Cera", "Muy translúcida: la luz la atraviesa y borra las sombras duras.", "Velas, frutas, queso, jabón y figuras de cera."},
		{"Nieve", "Blanco con sombras azuladas y destellos sueltos al moverte.", "Suelo nevado, muñecos de nieve y tejados."},
		{"Hielo", "Vetas por dentro, bordes visibles y centro que deja ver el fondo.", "Lagos helados, cuevas, carámbanos y magia de hielo realista.", Gem},
		{"Arena", "Ondas suaves del viento y granos que centellean.", "Playas, desiertos y dunas."},
		{"Barro mojado", "Oscuro, blando y con charquitos que reflejan.", "Pantanos, caminos tras la lluvia y trincheras."},
		{"Lava", "Costra oscura con grietas que emiten luz propia. El latido la hace parecer viva.", "Volcanes, infiernos y zonas de peligro: avisa al jugador de que no pise."}}},
	{"Plástico, cristal y joyas", false, {
		{"Plástico", "Color liso y brillo blanco. Si algo te sale plástico sin querer, sube la rugosidad y la variación.", "Juguetes, mandos, cubos, señales y mobiliario moderno."},
		{"Goma", "Casi negro y muy mate, con un brillo ancho y apagado.", "Neumáticos, suelas, empuñaduras y cables."},
		{"Cristal", "Transparente de frente y espejo de lado. No deforma lo que hay detrás.", "Ventanas, botellas, vitrinas y cascos. Úsalo con medida: lo transparente cuesta más."},
		{"Jade", "Piedra pulida que deja entrar la luz.", "Joyas, estatuillas, reliquias y puzles de templo.", Knot},
		{"Perla", "Nácar: brillo suave con colores que cambian según el ángulo.", "Joyas, conchas, botones y objetos marinos."}}},
	{"Dibujo y anime", true, {
		{"Dibujo animado", "Dos tonos y contorno. Se lee de un vistazo, incluso en pantallas pequeñas.", "La base del estilo cartoon: personajes, plataformas y juegos para móvil."},
		{"Anime", "Un solo corte de sombra, muy limpio, con sombra de color y no gris.", "Personajes de anime, novelas visuales y juegos de rol."},
		{"Tres tonos", "Luz, medio tono y sombra con cortes secos. Más volumen que el anime y sin contorno.", "Objetos y escenarios que acompañan a personajes con contorno."},
		{"Héroe ilustrado", "Sombra fría, luz cálida y borde claro. Está pensado para que el personaje destaque sobre cualquier fondo.", "Juegos multijugador y de acción, donde hay que reconocer a cada uno al instante.", Knot},
		{"Frío y cálido (Gooch)", "En vez de oscurecer la sombra, la pinta azul y la luz naranja. Nunca se pierde un detalle en negro.", "Visores de piezas, tutoriales, planos y juegos de construir.", Knot},
		{"Oro de dibujo", "Oro por bandas, con mancha blanca y borde encendido.", "Monedas, cofres y premios en juegos de dibujo.", Knot}}},
	{"Cómic y tinta", true, {
		{"Cómic (puntos)", "La sombra se hace con puntos de imprenta, como en los cómics antiguos.", "Superhéroes, menús llamativos y escenas de impacto."},
		{"Pop azul (puntos)", "La misma idea en azul y con puntos grandes: aire de arte pop.", "Contraste con el amarillo: enemigos frente a aliados, por ejemplo."},
		{"Manga (tinta)", "Blanco, negro y rayas. Todo depende de la silueta, así que cuida la forma.", "Juegos en blanco y negro, recuerdos y escenas dramáticas."},
		{"Boceto a lápiz", "Trazos cruzados e irregulares: parece que alguien lo está dibujando.", "Diarios, sueños, tutoriales y juegos narrativos."},
		{"Grabado antiguo", "Rayas finas en sepia sobre papel viejo.", "Mapas, libros de monstruos, misterio y aventuras de época.", Knot}}},
	{"Pintado a mano", true, {
		{"Aventura", "El borde de la sombra se rompe como una pincelada. Basado en el shader de NekotoArts que me pasaste.", "Personajes y objetos en mundos abiertos de aire pintado."},
		{"Aventura: piedra", "Piedra de dibujo con la base verdosa, para que se funda con la hierba.", "Rocas, ruinas y muros en escenarios pintados."},
		{"Aventura: hoja", "Hoja de color vivo, con luz a través y viento.", "Hierba y árboles del mismo estilo.", Plant},
		{"Pintado a mano", "Manchas grandes de color y luz a medio camino entre real y dibujo.", "Juegos de rol y estrategia de fantasía, con muchos objetos en pantalla."},
		{"Acuarela", "Colores que se mezclan y sombras lavadas.", "Cuentos, juegos relajantes y mundos de ensueño."},
		{"Madera de dibujo", "Vetas grandes y claras, sin detalle fino.", "Cajas, puentes, letreros y casas de fantasía.", Cube},
		{"Nieve de dibujo", "Capa de nieve de borde limpio y sombra azul intensa.", "Niveles de invierno en juegos de dibujo."}}},
	{"Formas simples y retro", true, {
		{"Low poly", "Cada triángulo se ve plano. Bonito y muy barato: no necesita texturas.", "Juegos indie, móvil y prototipos. Usa modelos con pocos triángulos.", Gem},
		{"Bloques (pixel)", "Color a cuadritos del mismo tamaño en todo el objeto.", "Mundos de bloques y pixel art en 3D.", Cube},
		{"Consola antigua", "Colores a cuadros, caras planas y pocos tonos, como en las primeras consolas 3D.", "Terror retro y juegos de estilo años 90.", Knot},
		{"Arcilla", "Bultos suaves y sombra blanda, como hecho con los dedos.", "Juegos tiernos y maquetas. También para enseñar un modelo sin pintar."},
		{"Juguete de vinilo", "Plástico liso, brillante y de color puro.", "Muñecos coleccionables, puzles y juegos familiares.", Knot}}},
	{"Fantasía y efectos", true, {
		{"Cristal mágico", "Facetas, tornasol y luz que late por dentro.", "Gemas, maná, portales y recompensas raras.", Gem},
		{"Hielo de dibujo", "Facetas claras con borde blanco: se entiende que es hielo sin nada realista.", "Poderes de hielo, enemigos congelados y niveles de nieve.", Gem},
		{"Gelatina (slime)", "Translúcida, mojada y muy verde.", "Slimes, pociones, zonas pegajosas y gominolas."},
		{"Escamas de dragón", "Placas en relieve con un toque de tornasol.", "Dragones, serpientes, peces y armaduras exóticas.", Knot},
		{"Neón", "Oscuro por dentro y encendido en el borde.", "Ciberpunk, carreras nocturnas y juegos de ritmo.", Knot},
		{"Holograma", "Líneas que brillan y cuerpo transparente: se nota que no es sólido.", "Mapas, interfaces dentro del mundo y vistas previas al construir.", Knot},
		{"Campo de fuerza", "Casi invisible en el centro y brillante en el borde y en las celdas.", "Escudos, barreras y límites de zona."},
		{"Fantasma", "Transparente, azulado y ondulante.", "Espíritus, ecos del pasado y el modo invisible del jugador.", Plant},
		{"Disolver", "Se deshace a trozos con el borde ardiendo. Anima «Disolver» de 0 a 1.", "Muertes de enemigos, teletransportes, apariciones y objetos que se consumen."}}},
};

const std::vector<Group> kSky = {
	{"De día", false, {
		{"Día despejado", "Azul limpio con pocas nubes.", "El más versátil: no roba atención y se ve todo."},
		{"Nubes de verano", "Nubes de algodón a media altura.", "Exteriores en general, campo y ciudad."},
		{"Azul profundo", "Azul intenso y nubes muy blancas.", "Mar, islas y aventuras luminosas."},
		{"Cúmulos gigantes", "Nubes enormes a lo lejos.", "Paisajes abiertos donde quieras dar escala."},
		{"Cielo aborregado", "Cientos de nubecitas muy altas.", "Llanuras y desiertos: hace que el cielo parezca inmenso."}}},
	{"Atardecer y luz especial", false, {
		{"Atardecer", "Sol bajo y horizonte cálido.", "Finales, momentos tranquilos y siluetas."},
		{"Sol tras las nubes", "La luz sale por detrás y enciende los bordes.", "Descubrimientos y momentos épicos."},
		{"Ocaso de fuego", "Rojos y naranjas fuertes sobre turquesa.", "Clímax, batallas y portadas."}}},
	{"Mal tiempo y noche", false, {
		{"Tormenta", "Nubes densas y luz fría.", "Peligro y tensión. Con un clima de lluvia gana mucho."},
		{"Noche estrellada", "Vía láctea y luna.", "Acampadas, sigilo y exploración nocturna."}}},
	{"Anime", true, {
		{"Anime", "Nubes por bandas y azul vivo.", "El cielo base para personajes con sombras de dibujo."},
		{"Torre anime", "Nube gigante con contorno de tinta y borde encendido.", "Fondos de impacto y escenas de verano."},
		{"Torre de luz", "Nube enorme de amarillo a violeta, con rayos.", "Portadas, menús y llegadas a un lugar nuevo."},
		{"Verano pintado", "Nubes crema, rosa y lavanda.", "Pueblos, vacaciones y nostalgia."},
		{"Mar de nubes", "Miras las nubes desde arriba.", "Islas flotantes, vuelo y templos en el cielo."}}},
	{"Pintados y suaves", true, {
		{"Aventura", "Cielo claro de mundo abierto.", "Combínalo con los materiales y el agua de Aventura."},
		{"Cuento pintado", "Nubes redondas y colores cálidos.", "Cuentos y juegos familiares."},
		{"Acuarela", "Bordes lavados y tonos suaves.", "Juegos relajantes y narrativos."},
		{"Algodón pastel", "Turquesa y melocotón.", "Mundos dulces y tranquilos."},
		{"Turquesa y rosa", "Contraste fresco entre dos colores.", "Playas y fantasía."},
		{"Amanecer de ensueño", "Rosas y dorados muy suaves.", "Comienzos y sueños."},
		{"Chicle", "Rosas intensos.", "Mundos de caramelo y juegos casuales."}}},
	{"Inmensos", true, {
		{"Cielo sin fin", "Nubecitas hasta perderse en el horizonte.", "Viajes y desiertos: da sensación de infinito."},
		{"Ocaso en el bosque", "Verde oscuro con nubes de borde encendido.", "Bosques y misterio."},
		{"Eclipse de fuego", "Sol tapado y anillos de nubes ardiendo.", "Jefes finales y presagios."},
		{"Noche inmensa", "Estrellas, luna y nubes altísimas.", "Noches épicas en espacios abiertos."},
		{"Noche mágica", "Violetas y estrellas grandes.", "Hadas, magia y bosques encantados."}}},
	{"Gráficos y de otros mundos", true, {
		{"Cartel", "Franjas de color plano, como un póster.", "Juegos minimalistas y menús."},
		{"Pixel retro", "Cielo a cuadros.", "Pixel art y juegos retro."},
		{"Synthwave", "Sol gigante y degradado morado.", "Carreras, música y años 80."},
		{"Blanco y tinta", "Solo grises.", "Junto a Manga o Boceto."},
		{"Mundo rojo", "Aire ocre y polvoriento.", "Marte y ciencia ficción."},
		{"Planeta alienígena", "Colores imposibles.", "Planetas lejanos y fantasía."}}},
};

const std::vector<Group> kWater = {
	{"Naturales", false, {
		{"Lago", "Tranquilo y transparente en la orilla.", "Bosques, montañas y paseos en barca."},
		{"Río", "Con corriente que arrastra lo que flota.", "Cauces estrechos: gira la dirección hacia donde baja."},
		{"Mar abierto", "Olas altas y agua oscura.", "Barcos, tormentas y pesca."},
		{"Playa tropical", "Turquesa, muy clara y con fondo visible.", "Costas, islas y buceo."},
		{"Pantano", "Turbia y casi quieta.", "Terror, ciénagas y secretos: no se ve lo que hay debajo."},
		{"Piscina", "Limpia, con mucha luz bailando en el fondo.", "Casas, baños y niveles modernos."}}},
	{"Dibujo", true, {
		{"Anime", "Azul limpio con destellos.", "Junto al cielo y los materiales de anime."},
		{"Aventura (dibujo)", "Espuma dibujada y colores vivos.", "Mundos abiertos de estilo pintado."},
		{"Mar de leyenda", "Líneas blancas grandes sobre azul plano.", "Navegación entre islas de dibujo."},
		{"Cómic", "Colores planos y trazos marcados.", "Junto a Cómic (puntos)."},
		{"Cuento pintado", "Verdes suaves y espuma blanda.", "Cuentos y juegos familiares."},
		{"Blanco y tinta", "Sin color, solo líneas.", "Junto a Manga o Boceto."}}},
	{"Formas simples y retro", true, {
		{"Low poly", "Olas de caras planas.", "Escenas low poly e islas flotantes."},
		{"Pixel art", "Agua a cuadros.", "Mundos de bloques."}}},
	{"Fantasía", true, {
		{"Mágica", "Azul claro que brilla por dentro.", "Fuentes curativas y portales."},
		{"Bioluminiscente", "Luz turquesa donde hay movimiento.", "Cuevas y playas de noche."},
		{"Chicle", "Rosa y espesa.", "Mundos de caramelo."},
		{"Ácido", "Verde luminoso.", "Trampas: el color avisa de que hace daño."},
		{"Lava de dibujo", "Naranja encendido con costra clara.", "Volcanes y zonas mortales."}}},
};
}

void organize(ParamSet& s) {
	const auto& groups = s.id == "cielo" ? kSky : s.id == "agua" ? kWater : kSurface; std::vector<Preset> next;
	for (auto& g : groups) for (auto& r : g.rows) {
		auto it = std::find_if(s.presets.begin(), s.presets.end(), [&](const Preset& p) { return p.name == r.name; });
		if (it == s.presets.end()) throw std::runtime_error(std::string("El catalogo nombra un estilo que no existe: ") + r.name);
		Preset p = *it; s.presets.erase(it); p.stylized = g.stylized; p.category = g.name; p.what = r.what; p.when = r.when; p.shape = r.shape; next.push_back(p);
	}
	if (!s.presets.empty()) throw std::runtime_error("Falta en el catalogo: " + s.presets[0].name);
	s.presets = next;
}

const char* weatherHelp(const std::string& c) {
	static const std::vector<std::pair<const char*, const char*>> k = {
		{"Cielo", "Días y noches sin lluvia ni nieve. Sirven de punto de partida y para marcar el paso del tiempo."},
		{"Lluvia", "Escenas tristes, de misterio o de ciudad. Moja el suelo, así que luce mucho con luces cerca."},
		{"Tormentas", "Momentos de peligro y tensión. Resérvalas: si hay tormenta siempre, deja de impresionar."},
		{"Nieve y hielo", "Montaña, invierno y zonas polares. Queda redonda con los materiales de nieve y hielo."},
		{"Niebla", "Misterio y terror. Además esconde lo lejano, y eso ayuda a que el juego vaya más ligero."},
		{"Noche", "Sigilo, exploración y momentos de calma. Pon alguna luz cerca para que se vea por dónde se anda."},
		{"Polvo y humo", "Desiertos, ruinas, guerra y ciudades contaminadas. Tiñe toda la escena de un color."},
		{"Viento y estaciones", "Da vida sin molestar: hojas y pétalos en pueblos, jardines y paseos."},
		{"Fantasía", "Magia, maldiciones y zonas de jefe. El color avisa al jugador de que ahí pasa algo raro."},
	};
	for (auto& [n, t] : k) if (c == n) return t;
	return "";
}
