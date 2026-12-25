#include "params.h"
#include <algorithm>
#include <cstdlib>
#include <stdexcept>

Param& ParamSet::at(const std::string& key) {
	for (auto& p : items) if (p.key == key) return p;
	throw std::out_of_range("Parametro desconocido: " + key);
}
const Param& ParamSet::at(const std::string& key) const { return const_cast<ParamSet*>(this)->at(key); }
void ParamSet::reset() { current.clear(); for (auto& p : items) for (int i = 0; i < 3; i++) p.v[i] = p.def[i]; }
void ParamSet::apply(const Preset& pr) {
	reset(); current = pr.name;
	for (auto& [k, val] : pr.values) { Param& p = at(k); for (size_t i = 0; i < val.size() && i < 3; i++) p.v[i] = val[i]; }
}
bool ParamSet::apply(const std::string& name) {
	for (auto& p : presets) if (p.name == name) { apply(p); return true; }
	return false;
}

namespace {
struct Builder {
	ParamSet s;
	std::string group;
	Param& add(Param::Type t, const char* key, const char* label, float a, float b, float c, float mn, float mx, const char* help) {
		Param p; p.type = t; p.key = key; p.label = label; p.help = help; p.group = group; p.min = mn; p.max = mx;
		p.v[0] = p.def[0] = a; p.v[1] = p.def[1] = b; p.v[2] = p.def[2] = c;
		s.items.push_back(p); return s.items.back();
	}
	void g(const char* n) { group = n; }
	Param& f(const char* k, const char* l, float d, float mn, float mx, const char* h) { return add(Param::Float, k, l, d, 0, 0, mn, mx, h); }
	Param& i(const char* k, const char* l, float d, float mn, float mx, const char* h) { return add(Param::Int, k, l, d, 0, 0, mn, mx, h); }
	Param& c(const char* k, const char* l, float r, float gg, float b, const char* h) { return add(Param::Color, k, l, r, gg, b, 0, 1, h); }
	Param& b(const char* k, const char* l, bool d, const char* h) { return add(Param::Bool, k, l, d ? 1.f : 0.f, 0, 0, 0, 1, h); }
};
}

ParamSet makeSkyParams() {
	Builder b; b.s.id = "cielo";
	b.g("Sol");
	b.f("sun_elevation", "Altura del sol (°)", 32, -20, 90, "0 = en el horizonte (amanecer/atardecer), 90 = mediodía, negativo = noche.");
	b.f("sun_azimuth", "Dirección del sol (°)", 115, -180, 180, "Hacia qué lado sale el sol, girando alrededor.");
	b.f("sun_size", "Tamaño del disco", 1.2f, 0.2f, 16, "El sol real mide 0,53°. Los estilos de dibujo quedan mejor con 4 o más.");
	b.c("sun_color", "Color del sol", 1, 0.96f, 0.9f, "Color de partida. La atmósfera lo vuelve naranja al bajar el sol.");
	b.f("sun_halo", "Halo", 0.6f, 0, 4, "Resplandor alrededor del disco.");
	b.f("light_energy", "Fuerza de la luz", 2.6f, 0, 8, "Cuánto ilumina el sol a los objetos de la escena.").shader = false;
	b.g("Atmósfera");
	b.f("sun_intensity", "Brillo del cielo", 20, 0, 60, "Cantidad total de luz que se dispersa en el aire.");
	b.f("rayleigh", "Azul del aire (Rayleigh)", 1, 0, 4, "Dispersión de las moléculas de aire: hace azul el día y rojo el atardecer.");
	b.f("mie", "Polvo y humedad (Mie)", 1, 0, 8, "Partículas en suspensión. Sube para un aire denso y blanquecino.");
	b.f("mie_focus", "Concentración junto al sol", 0.78f, 0, 0.95f, "Alto = el brillo del polvo se concentra junto al sol.");
	b.f("ozone", "Ozono", 1, 0, 4, "Mantiene el azul profundo al anochecer.");
	b.c("sky_tint", "Tinte", 1, 1, 1, "Multiplica el color de todo el cielo.");
	b.f("sky_saturation", "Saturación", 1, 0, 2, "Viveza de los colores.");
	b.c("ground_color", "Suelo lejano", 0.42f, 0.46f, 0.48f, "Color por debajo del horizonte.");
	b.g("Estilo de dibujo");
	b.f("sky_stylize", "Realista → pintado", 0, 0, 1, "0 usa física real; 1 usa los tres colores de abajo.");
	b.c("zenith_color", "Color arriba", 0.16f, 0.42f, 0.86f, "Color en lo más alto del cielo.");
	b.c("horizon_color", "Color en el horizonte", 0.66f, 0.86f, 0.97f, "Color a ras de suelo.");
	b.f("sky_steps", "Tonos (cartel)", 0, 0, 16, "0 = degradado suave. 4-8 = franjas de color planas, como un póster o un cómic.");
	b.f("sky_pixel", "Pixelado", 0, 0, 12, "0 = sin píxeles. 3-8 = cielo retro.");
	b.c("sunset_color", "Color del atardecer", 1, 0.5f, 0.25f, "Aparece cuando el sol está bajo.");
	b.c("side_color", "Segundo color, a un lado", 0.55f, 0.35f, 0.68f, "Tiñe un lado del horizonte: por ejemplo morado a la izquierda y turquesa a la derecha.");
	b.f("side_amount", "Fuerza del segundo color", 0, 0, 1, "");
	b.f("side_direction", "Lado del segundo color (°)", -70, -180, 180, "Hacia dónde queda ese color.");
	b.g("Nubes");
	b.f("cloud_cover", "Cantidad", 0.5f, 0, 1, "0 = despejado, 1 = cubierto.");
	b.f("cloud_density", "Densidad", 1, 0.05f, 4, "Lo opacas que son.");
	b.f("cloud_scale", "Tamaño", 2.4f, 0.4f, 8, "Tamaño de cada nube.");
	b.f("cloud_height", "Altura (km)", 1.2f, 0.4f, 6, "Altura de la base.");
	b.f("cloud_thickness", "Grosor (km)", 2.4f, 0.2f, 12, "Cuánto crecen hacia arriba.");
	b.f("cloud_softness", "Suavidad", 0.15f, 0, 1, "0 = bordes definidos, 1 = difusas como niebla.");
	b.f("cloud_detail", "Detalle", 0.7f, 0, 1.5f, "Rizos pequeños en los bordes.");
	b.f("cloud_bands", "Bandas de dibujo", 0, 0, 6, "0 = luz suave. Con 2-4 la sombra va a escalones, como en el anime.");
	b.f("cloud_silver", "Borde brillante", 1, 0, 4, "Brillo del contorno cuando el sol queda detrás.");
	b.c("cloud_color", "Color", 1, 1, 1, "Color de la nube iluminada.");
	b.c("cloud_shadow_color", "Color de la sombra", 0.55f, 0.65f, 0.8f, "Color de la parte de abajo.");
	b.f("cloud_clearing", "Cielo abierto encima (km)", 0, 0, 30, "Deja un claro sobre la cámara para que las nubes se levanten a lo lejos.");
	b.f("cloud_flat", "Aplastadas", 0, 0, 1, "0 = torres altas de algodón, 1 = capa baja y plana.");
	b.f("cirrus_amount", "Nubes altas (cirros)", 0.25f, 0, 1, "Velos finos a gran altura.");
	b.g("Luz en las nubes");
	b.f("cloud_glow", "Luz por detrás", 0, 0, 3, "Las partes finas se encienden cuando el sol queda detrás, como en un atardecer real.");
	b.f("cloud_rim", "Borde encendido", 0, 0, 1, "Filo de luz en el lado que mira al sol.");
	b.c("cloud_rim_color", "Color del borde", 1, 0.55f, 0.15f, "");
	b.f("sky_beams", "Rayos de sol", 0, 0, 2, "Haces de luz que se abren por el cielo desde detrás de las nubes.");
	b.f("cloud_mid", "Tercer color", 0, 0, 1, "Añade un color intermedio entre la luz y la sombra: por ejemplo rosa entre amarillo y violeta.");
	b.c("cloud_mid_color", "Color intermedio", 1, 0.5f, 0.55f, "");
	b.f("cloud_ink", "Contorno de tinta", 0, 0, 1, "Línea oscura en los bordes, como en el anime dibujado a mano.");
	b.g("Torre de nubes");
	b.f("tower_amount", "Torre gigante", 0, 0, 1, "Una nube enorme que domina el cielo. Sube también el Grosor de las nubes: es lo alta que llega.");
	b.f("tower_direction", "Dirección (°)", 8, -180, 180, "");
	b.f("tower_distance", "Distancia (km)", 14, 4, 40, "Más cerca = más imponente.");
	b.f("tower_size", "Anchura (km)", 8, 2, 20, "");
	b.g("Sobre las nubes");
	b.f("sky_altitude", "Altura de la cámara (km)", 0, 0, 12, "0 = en el suelo. Ponla por encima de la base de las nubes para ver un mar de nubes a tus pies (ideal para islas flotantes).");
	b.g("Cielo inmenso (muy alto)");
	b.f("puffs_amount", "Copos altos", 0, 0, 1, "Muchas nubes pequeñas a gran altura, hasta el horizonte. Son las que hacen que el cielo parezca enorme.");
	b.f("puffs_scale", "Tamaño de los copos", 1, 0.3f, 5, "Cuanto más pequeños, más alto y grande parece el cielo.");
	b.f("puffs_height", "Altura de los copos (km)", 8, 3, 16, "Más alto = se ven más pequeños y se juntan más hacia el horizonte.");
	b.f("puffs_group", "Agrupados en bancos", 0.35f, 0, 1, "0 = repartidos por todo el cielo, 1 = en grupos con claros grandes.");
	b.f("puffs_contrast", "Contraste de los copos", 0.5f, 0, 1, "Alto = borde encendido y centro oscuro, como en el anime.");
	b.f("vortex_amount", "Remolino alrededor del sol", 0, 0, 1, "Anillos gigantes de nubes que rodean el sol (o la luna, de noche).");
	b.f("vortex_rings", "Anillos del remolino", 3, 1, 8, "Cuántos anillos se ven.");
	b.f("sun_eclipse", "Eclipse", 0, 0, 1, "1 = un disco oscuro tapa el sol y deja un anillo de fuego. No oscurece la escena: para eso baja la fuerza de la luz.");
	b.f("sky_brush", "Pinceladas", 0, 0, 1, "Trazos largos de pincel que giran alrededor del sol.");
	b.g("Movimiento y sombras");
	b.f("cloud_speed", "Viento", 1, 0, 20, "Velocidad a la que pasan las nubes.");
	b.f("cloud_direction", "Dirección del viento (°)", 60, -180, 180, "Hacia dónde se mueven.");
	b.f("cloud_evolve", "Cambio de forma", 1, 0, 10, "Las nubes crecen y se deshacen mientras pasan. 0 = solo se desplazan.");
	b.f("cloud_shadow", "Sombra de las nubes", 0.75f, 0, 1, "Cuando una nube tapa el sol, oscurece el suelo y el agua por donde pasa.");
	b.f("cloud_shadow_zoom", "Sombras más pequeñas", 30, 1, 100, "1 = tamaño real (una nube cubre cientos de metros). Más alto = manchas pequeñas, para mapas pequeños.");
	b.f("cloud_hd", "Nitidez", 1, 0, 1, "Alta = las nubes se dibujan a la resolución completa de la pantalla. Rápida = a la mitad: más borrosas, pero la aplicación y el juego van bastante más rápidos.").type = Param::Choice;
	b.s.items.back().choices = {"Rápida", "Alta (HD)"}; b.s.items.back().shader = false;
	b.i("cloud_steps", "Calidad", 40, 8, 96, "Pasos por píxel. Más = mejor y más lento. 24-40 va bien para juegos.").shader = false;
	b.g("Noche");
	b.c("night_color", "Color de la noche", 0.1f, 0.16f, 0.34f, "Tono del cielo sin sol.");
	b.f("star_brightness", "Brillo de estrellas", 1, 0, 6, "");
	b.f("star_density", "Cantidad de estrellas", 0.5f, 0, 1, "");
	b.f("star_size", "Tamaño de estrellas", 1, 0.5f, 4, "");
	b.f("star_dusk", "Estrellas antes de la noche", 0, 0, 1, "0 = solo de noche. Más alto = también se ven al atardecer o de día.");
	b.f("star_twinkle", "Parpadeo", 0.4f, 0, 1, "");
	b.f("milky_way", "Vía láctea", 1, 0, 4, "Banda de luz que cruza el cielo.");
	b.f("moon_elevation", "Altura de la luna (°)", 38, -20, 90, "");
	b.f("moon_azimuth", "Dirección de la luna (°)", -30, -180, 180, "");
	b.f("moon_size", "Tamaño de la luna", 2.5f, 0.3f, 20, "La real mide 0,5°.");
	b.f("moon_phase", "Fase", 0.25f, 0, 1, "0 = llena, 1 = nueva.");
	b.c("moon_color", "Color de la luna", 0.86f, 0.9f, 1, "");
	b.g("Bruma y ambiente");
	b.f("haze_amount", "Bruma en el horizonte", 0.15f, 0, 1, "Funde el horizonte con el color de la bruma.");
	b.c("haze_color", "Color de la bruma", 0.75f, 0.83f, 0.9f, "");
	b.f("fog_density", "Niebla sobre la escena", 0.0012f, 0, 0.03f, "Niebla que tapa los objetos lejanos (se exporta al Environment).").shader = false;
	b.f("ambient_energy", "Luz ambiente", 1, 0, 4, "Luz que llega a las sombras desde el cielo.").shader = false;
	b.f("exposure", "Exposición", 1, 0.1f, 6, "Como el diafragma de una cámara: aclara u oscurece todo.").shader = false;

	const std::vector<float> none{0};
	b.s.presets = {
		{"Día despejado", {{"cloud_cover", {0.3f}}, {"cloud_thickness", {1.4f}}, {"sun_elevation", {48}}}},
		{"Nubes de verano", {{"cloud_cover", {0.46f}}}},
		{"Azul profundo", {{"sky_stylize", {1}}, {"zenith_color", {0, 0.3f, 0.6f}}, {"horizon_color", {0.12f, 0.52f, 0.72f}}, {"cloud_cover", {0.42f}}, {"cloud_color", {1, 0.98f, 0.95f}}, {"cloud_shadow_color", {0.56f, 0.64f, 0.78f}}, {"cirrus_amount", {0.08f}}, {"haze_amount", {0.05f}}, {"haze_color", {0.45f, 0.68f, 0.8f}}, {"cloud_detail", {0.95f}}, {"sun_elevation", {42}}}},
		{"Cúmulos gigantes", {{"cloud_clearing", {9}}, {"sky_stylize", {1}}, {"zenith_color", {0, 0.46f, 0.82f}}, {"horizon_color", {0.36f, 0.7f, 0.92f}}, {"cloud_cover", {0.6f}}, {"cloud_thickness", {5.5f}}, {"cloud_scale", {3.6f}}, {"cloud_color", {1, 0.97f, 0.9f}}, {"cloud_shadow_color", {0.62f, 0.68f, 0.85f}}, {"cirrus_amount", none}, {"haze_amount", {0.1f}}, {"haze_color", {0.55f, 0.74f, 0.9f}}, {"sun_elevation", {30}}}},
		{"Algodón pastel", {{"cloud_clearing", {8}}, {"sky_stylize", {1}}, {"zenith_color", {0.3f, 0.62f, 0.78f}}, {"horizon_color", {0.5f, 0.62f, 0.82f}}, {"side_color", {0.78f, 0.6f, 0.84f}}, {"side_amount", {0.6f}}, {"cloud_cover", {0.6f}}, {"cloud_thickness", {4.5f}}, {"cloud_scale", {3}}, {"cloud_color", {1, 0.9f, 0.86f}}, {"cloud_shadow_color", {0.72f, 0.64f, 0.88f}}, {"sunset_color", {0.85f, 0.6f, 0.8f}}, {"sun_color", {1, 0.88f, 0.84f}}, {"sun_elevation", {20}}, {"sun_azimuth", {-105}}, {"cirrus_amount", {0.7f}}, {"haze_amount", {0.22f}}, {"haze_color", {0.72f, 0.58f, 0.82f}}, {"light_energy", {2.2f}}}},
		{"Turquesa y rosa", {{"sky_stylize", {1}}, {"zenith_color", {0, 0.55f, 0.66f}}, {"horizon_color", {0.2f, 0.7f, 0.78f}}, {"cloud_cover", {0.58f}}, {"cloud_thickness", {1.3f}}, {"cloud_flat", {0.4f}}, {"cloud_color", {1, 0.87f, 0.86f}}, {"cloud_shadow_color", {0.86f, 0.72f, 0.75f}}, {"cirrus_amount", none}, {"haze_amount", {0.1f}}, {"haze_color", {0.9f, 0.8f, 0.82f}}, {"sun_elevation", {55}}, {"cloud_detail", {1}}}},
		{"Atardecer", {{"sun_elevation", {4}}, {"sun_azimuth", {12}}, {"mie", {1.8f}}, {"cloud_cover", {0.42f}}, {"cirrus_amount", {0.35f}}, {"exposure", {1.7f}}, {"haze_color", {0.95f, 0.62f, 0.42f}}, {"haze_amount", {0.12f}}, {"light_energy", {3.4f}}, {"cloud_shadow_color", {0.5f, 0.45f, 0.6f}}}},
		{"Sol tras las nubes", {{"sun_elevation", {9}}, {"sun_azimuth", {14}}, {"mie", {1.6f}}, {"cloud_cover", {0.52f}}, {"cloud_thickness", {3}}, {"cloud_clearing", {5}}, {"cloud_glow", {2}}, {"cloud_rim", {0.55f}}, {"cloud_rim_color", {1, 0.72f, 0.4f}}, {"cloud_silver", {2}}, {"sky_beams", {0.5f}}, {"cirrus_amount", {0.3f}}, {"exposure", {1.4f}}, {"cloud_shadow_color", {0.5f, 0.47f, 0.62f}}, {"haze_color", {0.95f, 0.7f, 0.5f}}, {"light_energy", {3}}}},
		{"Ocaso de fuego", {{"sky_stylize", {0.9f}}, {"zenith_color", {0, 0.52f, 0.78f}}, {"horizon_color", {0.5f, 0.75f, 0.85f}}, {"sunset_color", {1, 0.6f, 0.3f}}, {"sun_elevation", {5}}, {"sun_azimuth", {25}}, {"sun_color", {1, 0.78f, 0.5f}}, {"puffs_amount", {0.62f}}, {"cloud_cover", {0.42f}}, {"cloud_thickness", {1.3f}}, {"cloud_flat", {0.5f}}, {"cloud_softness", {0.4f}}, {"cloud_color", {0.75f, 0.6f, 0.55f}}, {"cloud_shadow_color", {0.3f, 0.36f, 0.47f}}, {"cloud_height", {0.9f}}, {"cirrus_amount", {0.3f}}, {"haze_amount", {0.12f}}, {"haze_color", {0.95f, 0.65f, 0.42f}}, {"exposure", {1.25f}}, {"light_energy", {3}}}},
		{"Tormenta", {{"cirrus_amount", none}, {"cloud_cover", {0.62f}}, {"cloud_density", {1.6f}}, {"cloud_thickness", {3}}, {"cloud_height", {0.9f}}, {"cloud_scale", {2.6f}}, {"cloud_softness", {0.2f}}, {"sky_saturation", {0.35f}}, {"sun_intensity", {10}}, {"light_energy", {1.2f}}, {"cloud_color", {0.8f, 0.83f, 0.88f}}, {"cloud_shadow_color", {0.56f, 0.6f, 0.67f}}, {"haze_amount", {0.55f}}, {"haze_color", {0.5f, 0.54f, 0.6f}}, {"fog_density", {0.006f}}, {"cloud_speed", {5}}}},
		{"Cielo aborregado", {{"sun_elevation", {24}}, {"sun_azimuth", {35}}, {"cloud_cover", {0}}, {"cirrus_amount", {0.3f}}, {"puffs_amount", {0.55f}}, {"puffs_group", {0.4f}}, {"cloud_detail", {0.8f}}, {"haze_amount", {0.12f}}}},
		{"Noche estrellada", {{"sun_elevation", {-18}}, {"cloud_cover", {0.3f}}, {"cirrus_amount", {0.05f}}, {"exposure", {2.2f}}, {"star_density", {0.75f}}, {"star_brightness", {2}}, {"milky_way", {2.4f}}, {"light_energy", {1.6f}}}},
		{"Ocaso en el bosque", {{"sky_stylize", {1}}, {"zenith_color", {0.1f, 0.2f, 0.22f}}, {"horizon_color", {0.5f, 0.56f, 0.5f}}, {"sunset_color", {1, 0.9f, 0.6f}}, {"sun_elevation", {9}}, {"sun_azimuth", {55}}, {"sun_color", {1, 0.92f, 0.7f}}, {"sun_size", {3}}, {"cloud_cover", {0}}, {"cloud_color", {0.98f, 0.9f, 0.74f}}, {"cloud_shadow_color", {0.44f, 0.36f, 0.34f}}, {"cloud_softness", {0.04f}}, {"cloud_detail", {1}}, {"puffs_amount", {0.47f}}, {"puffs_scale", {1.7f}}, {"puffs_group", {0.75f}}, {"puffs_contrast", {0.95f}}, {"cirrus_amount", {0.2f}}, {"haze_amount", {0.22f}}, {"haze_color", {0.95f, 0.88f, 0.62f}}}},
		{"Cielo sin fin", {{"sky_stylize", {1}}, {"zenith_color", {0.9f, 0.6f, 0.38f}}, {"horizon_color", {0.34f, 0.74f, 0.44f}}, {"sunset_color", {0.98f, 0.9f, 0.6f}}, {"sun_elevation", {40}}, {"sun_azimuth", {10}}, {"sun_color", {1, 0.93f, 0.72f}}, {"cloud_cover", {0}}, {"cloud_color", {1, 0.95f, 0.76f}}, {"cloud_shadow_color", {0.88f, 0.68f, 0.44f}}, {"cloud_softness", {0.05f}}, {"cloud_detail", {0.7f}}, {"puffs_amount", {0.6f}}, {"puffs_scale", {1.1f}}, {"puffs_group", {0.15f}}, {"puffs_contrast", {0.3f}}, {"cirrus_amount", {0.1f}}, {"haze_amount", {0.06f}}, {"haze_color", {0.85f, 0.93f, 0.7f}}}},
		{"Eclipse de fuego", {{"sky_stylize", {1}}, {"zenith_color", {0.12f, 0.5f, 0.66f}}, {"horizon_color", {0.55f, 0.72f, 0.62f}}, {"sunset_color", {1, 0.5f, 0.12f}}, {"sun_elevation", {13}}, {"sun_azimuth", {14}}, {"sun_size", {7}}, {"sun_halo", {1.6f}}, {"sun_color", {1, 0.85f, 0.42f}}, {"sun_eclipse", {1}}, {"vortex_amount", {0.7f}}, {"sky_brush", {0.55f}}, {"cloud_cover", {0}}, {"cloud_shadow_color", {0.42f, 0.4f, 0.5f}}, {"cirrus_amount", {0.3f}}, {"haze_amount", {0.1f}}, {"haze_color", {1, 0.6f, 0.25f}}}},
		{"Noche inmensa", {{"sky_stylize", {1}}, {"sun_elevation", {-18}}, {"night_color", {0.1f, 0.22f, 0.42f}}, {"star_brightness", {2}}, {"star_density", {0.8f}}, {"star_size", {1.3f}}, {"milky_way", {3}}, {"moon_elevation", {24}}, {"moon_azimuth", {-8}}, {"moon_size", {6}}, {"moon_phase", {0.1f}}, {"cloud_cover", {0}}, {"cloud_softness", {0.08f}}, {"puffs_amount", {0.38f}}, {"puffs_group", {0.7f}}, {"puffs_scale", {1.5f}}, {"puffs_contrast", {0.6f}}, {"cirrus_amount", {0.1f}}, {"exposure", {2.2f}}, {"light_energy", {2}}, {"cloud_shadow_color", {0.3f, 0.42f, 0.62f}}}},
		{"Mar de nubes", {{"sky_stylize", {1}}, {"sky_altitude", {4.2f}}, {"zenith_color", {0.85f, 0.6f, 0.76f}}, {"horizon_color", {1, 0.78f, 0.6f}}, {"sunset_color", {1, 0.84f, 0.5f}}, {"ground_color", {0.66f, 0.45f, 0.72f}}, {"sun_elevation", {7}}, {"sun_azimuth", {28}}, {"sun_size", {3}}, {"sun_color", {1, 0.86f, 0.62f}}, {"sun_halo", {1.5f}}, {"cloud_cover", {0.72f}}, {"cloud_height", {0.8f}}, {"cloud_thickness", {5.5f}}, {"cloud_scale", {2.6f}}, {"cloud_clearing", {16}}, {"cloud_softness", {0.2f}}, {"cloud_color", {1, 0.84f, 0.78f}}, {"cloud_mid", {0.8f}}, {"cloud_mid_color", {0.92f, 0.5f, 0.66f}}, {"cloud_shadow_color", {0.62f, 0.47f, 0.74f}}, {"cloud_glow", {1}}, {"puffs_amount", {0.36f}}, {"puffs_scale", {3}}, {"puffs_group", {0.6f}}, {"puffs_contrast", {0.3f}}, {"cirrus_amount", {0.4f}}, {"haze_amount", {0.12f}}, {"haze_color", {1, 0.7f, 0.62f}}, {"cloud_flat", {0}}, {"cloud_detail", {0.8f}}}},
		{"Torre de luz", {{"sky_stylize", {1}}, {"zenith_color", {0.04f, 0.2f, 0.56f}}, {"horizon_color", {0.36f, 0.46f, 0.8f}}, {"sunset_color", {1, 0.6f, 0.5f}}, {"sun_elevation", {24}}, {"sun_azimuth", {-118}}, {"sun_color", {1, 0.86f, 0.6f}}, {"tower_amount", {1}}, {"cloud_thickness", {11}}, {"cloud_cover", {0.55f}}, {"cloud_height", {0.8f}}, {"cloud_scale", {3}}, {"cloud_clearing", {11}}, {"cloud_softness", {0.05f}}, {"cloud_detail", {0.9f}}, {"cloud_bands", {4}}, {"cloud_color", {1, 0.9f, 0.62f}}, {"cloud_mid", {0.8f}}, {"cloud_mid_color", {1, 0.45f, 0.5f}}, {"cloud_shadow_color", {0.48f, 0.42f, 0.74f}}, {"sky_beams", {0.6f}}, {"sky_brush", {0.2f}}, {"puffs_amount", {0.28f}}, {"puffs_group", {0.8f}}, {"puffs_scale", {2}}, {"cirrus_amount", {0}}, {"haze_amount", {0.2f}}, {"haze_color", {0.75f, 0.55f, 0.78f}}, {"tower_size", {9}}}},
		{"Verano pintado", {{"sky_stylize", {1}}, {"zenith_color", {0.08f, 0.34f, 0.74f}}, {"horizon_color", {0.55f, 0.82f, 0.95f}}, {"side_color", {0.95f, 0.6f, 0.65f}}, {"side_amount", {0.35f}}, {"side_direction", {60}}, {"sun_elevation", {34}}, {"sun_azimuth", {-125}}, {"sun_color", {1, 0.94f, 0.82f}}, {"tower_amount", {0.9f}}, {"tower_direction", {10}}, {"tower_size", {11}}, {"cloud_thickness", {9}}, {"cloud_cover", {0.55f}}, {"cloud_clearing", {10}}, {"cloud_scale", {3}}, {"cloud_softness", {0.12f}}, {"cloud_detail", {0.7f}}, {"cloud_color", {1, 0.97f, 0.9f}}, {"cloud_mid", {0.65f}}, {"cloud_mid_color", {1, 0.6f, 0.55f}}, {"cloud_shadow_color", {0.55f, 0.6f, 0.84f}}, {"sky_brush", {0.3f}}, {"puffs_amount", {0.36f}}, {"puffs_group", {0.5f}}, {"cirrus_amount", {0.3f}}, {"haze_amount", {0.2f}}, {"haze_color", {0.95f, 0.75f, 0.8f}}}},
		{"Torre anime", {{"sky_stylize", {1}}, {"zenith_color", {0.03f, 0.2f, 0.5f}}, {"horizon_color", {0.55f, 0.7f, 0.92f}}, {"sunset_color", {1, 0.78f, 0.4f}}, {"sun_elevation", {26}}, {"sun_azimuth", {100}}, {"sun_size", {4}}, {"sun_color", {1, 0.95f, 0.78f}}, {"tower_amount", {1}}, {"tower_distance", {13}}, {"tower_size", {8}}, {"cloud_thickness", {11}}, {"cloud_cover", {0.55f}}, {"cloud_height", {0.8f}}, {"cloud_clearing", {9}}, {"cloud_scale", {3.2f}}, {"cloud_softness", {0}}, {"cloud_detail", {0.6f}}, {"cloud_bands", {2}}, {"cloud_color", {1, 0.98f, 0.88f}}, {"cloud_shadow_color", {0.5f, 0.62f, 0.85f}}, {"cloud_rim", {1}}, {"cloud_rim_color", {1, 0.55f, 0.12f}}, {"cloud_ink", {0.6f}}, {"sky_beams", {1}}, {"cirrus_amount", {0.15f}}, {"haze_amount", {0.15f}}, {"haze_color", {1, 0.82f, 0.6f}}}},
		{"Aventura", {{"sky_stylize", {1}}, {"zenith_color", {0.16f, 0.46f, 0.78f}}, {"horizon_color", {0.68f, 0.88f, 0.88f}}, {"sunset_color", {1, 0.8f, 0.5f}}, {"sun_color", {1, 0.95f, 0.8f}}, {"sun_elevation", {34}}, {"cloud_cover", {0.5f}}, {"cloud_thickness", {3}}, {"cloud_clearing", {5}}, {"cloud_softness", {0.35f}}, {"cloud_detail", {0.5f}}, {"cloud_bands", {4}}, {"cloud_color", {1, 0.99f, 0.93f}}, {"cloud_shadow_color", {0.62f, 0.76f, 0.86f}}, {"cirrus_amount", {0.5f}}, {"haze_amount", {0.4f}}, {"haze_color", {0.78f, 0.92f, 0.86f}}}},
		{"Cuento pintado", {{"sky_stylize", {1}}, {"zenith_color", {0.1f, 0.42f, 0.76f}}, {"horizon_color", {0.55f, 0.82f, 0.92f}}, {"cloud_cover", {0.62f}}, {"cloud_thickness", {6.5f}}, {"cloud_scale", {3.4f}}, {"cloud_clearing", {8}}, {"cloud_softness", {0.08f}}, {"cloud_detail", {0.8f}}, {"cloud_bands", {3}}, {"cloud_color", {1, 0.98f, 0.92f}}, {"cloud_shadow_color", {0.6f, 0.74f, 0.9f}}, {"cirrus_amount", {0}}, {"haze_amount", {0.12f}}, {"haze_color", {0.75f, 0.9f, 0.95f}}, {"sun_elevation", {38}}}},
		{"Synthwave", {{"sky_stylize", {1}}, {"sky_steps", {10}}, {"zenith_color", {0.07f, 0.02f, 0.25f}}, {"horizon_color", {0.95f, 0.2f, 0.6f}}, {"sunset_color", {1, 0.5f, 0.2f}}, {"sun_elevation", {9}}, {"sun_azimuth", {12}}, {"sun_size", {16}}, {"sun_color", {1, 0.62f, 0.4f}}, {"cloud_cover", {0.36f}}, {"cloud_flat", {0.7f}}, {"cloud_thickness", {1.2f}}, {"cloud_color", {1, 0.45f, 0.7f}}, {"cloud_shadow_color", {0.35f, 0.12f, 0.5f}}, {"cirrus_amount", {0.3f}}, {"haze_amount", {0.2f}}, {"haze_color", {0.95f, 0.3f, 0.65f}}, {"light_energy", {2.6f}}}},
		{"Chicle", {{"sky_stylize", {1}}, {"zenith_color", {0.5f, 0.72f, 0.98f}}, {"horizon_color", {1, 0.78f, 0.9f}}, {"cloud_cover", {0.55f}}, {"cloud_thickness", {4}}, {"cloud_clearing", {6}}, {"cloud_softness", {0.12f}}, {"cloud_detail", {0.4f}}, {"cloud_bands", {2}}, {"cloud_color", {1, 0.86f, 0.94f}}, {"cloud_shadow_color", {0.86f, 0.66f, 0.95f}}, {"cirrus_amount", {0}}, {"haze_amount", {0.15f}}, {"haze_color", {1, 0.85f, 0.93f}}, {"sun_elevation", {40}}}},
		{"Amanecer de ensueño", {{"sky_stylize", {1}}, {"zenith_color", {0.4f, 0.48f, 0.82f}}, {"horizon_color", {1, 0.76f, 0.62f}}, {"sunset_color", {1, 0.7f, 0.55f}}, {"side_color", {0.6f, 0.5f, 0.85f}}, {"side_amount", {0.45f}}, {"sun_elevation", {8}}, {"sun_azimuth", {18}}, {"sun_size", {4}}, {"sun_color", {1, 0.85f, 0.7f}}, {"cloud_cover", {0.45f}}, {"cloud_flat", {0.3f}}, {"cloud_softness", {0.5f}}, {"cloud_color", {1, 0.86f, 0.8f}}, {"cloud_shadow_color", {0.66f, 0.56f, 0.8f}}, {"puffs_amount", {0.55f}}, {"haze_amount", {0.4f}}, {"haze_color", {1, 0.8f, 0.7f}}}},
		{"Noche mágica", {{"sky_stylize", {1}}, {"sun_elevation", {-20}}, {"night_color", {0.12f, 0.16f, 0.5f}}, {"star_brightness", {3}}, {"star_density", {0.85f}}, {"star_twinkle", {0.8f}}, {"milky_way", {3}}, {"moon_size", {14}}, {"moon_phase", {0.12f}}, {"moon_elevation", {26}}, {"moon_azimuth", {-12}}, {"moon_color", {1, 0.95f, 0.8f}}, {"cloud_cover", {0.36f}}, {"cloud_bands", {3}}, {"cirrus_amount", {0.1f}}, {"exposure", {2.2f}}, {"light_energy", {2}}}},
		{"Mundo rojo", {{"sky_steps", {10}}, {"cloud_cover", {0.45f}}, {"exposure", {1.5f}}, {"cloud_shadow_color", {0.62f, 0.2f, 0.2f}}, {"cloud_color", {1, 0.5f, 0.36f}}, {"sky_stylize", {1}}, {"zenith_color", {0.25f, 0.03f, 0.05f}}, {"horizon_color", {0.95f, 0.3f, 0.12f}}, {"sunset_color", {1, 0.55f, 0.2f}}, {"sun_elevation", {12}}, {"sun_azimuth", {20}}, {"sun_size", {8}}, {"sun_color", {1, 0.6f, 0.35f}}, {"cloud_bands", {3}}, {"cirrus_amount", {0.4f}}, {"cloud_clearing", {4}}, {"haze_amount", {0.3f}}, {"haze_color", {0.85f, 0.25f, 0.12f}}}},
		{"Blanco y tinta", {{"sky_stylize", {1}}, {"sky_saturation", {0}}, {"sky_steps", {4}}, {"zenith_color", {0.55f, 0.55f, 0.55f}}, {"horizon_color", {0.92f, 0.92f, 0.92f}}, {"cloud_cover", {0.5f}}, {"cloud_thickness", {4}}, {"cloud_clearing", {6}}, {"cloud_bands", {2}}, {"cloud_softness", {0.02f}}, {"cloud_color", {1, 1, 1}}, {"cloud_shadow_color", {0.4f, 0.4f, 0.42f}}, {"cirrus_amount", {0}}, {"haze_amount", {0}}, {"sun_color", {1, 1, 1}}}},
		{"Anime", {{"cloud_clearing", {7}}, {"sky_stylize", {1}}, {"sun_size", {4}}, {"cloud_cover", {0.55f}}, {"cloud_bands", {3}}, {"cloud_softness", {0.02f}}, {"cloud_detail", {0.6f}}, {"cloud_scale", {3.2f}}, {"cloud_thickness", {4.5f}}, {"cloud_shadow_color", {0.62f, 0.74f, 0.95f}}, {"cirrus_amount", {0.2f}}, {"haze_amount", {0.1f}}, {"zenith_color", {0.08f, 0.36f, 0.88f}}}},
		{"Cartel", {{"sky_stylize", {1}}, {"sky_steps", {6}}, {"zenith_color", {0.05f, 0.35f, 0.62f}}, {"horizon_color", {0.98f, 0.8f, 0.55f}}, {"sun_size", {9}}, {"sun_azimuth", {15}}, {"sun_elevation", {14}}, {"cloud_cover", {0.5f}}, {"cloud_bands", {2}}, {"cloud_softness", {0.02f}}, {"cloud_detail", {0.45f}}, {"cloud_clearing", {5}}, {"cirrus_amount", none}, {"haze_amount", {0.05f}}, {"cloud_shadow_color", {0.75f, 0.5f, 0.52f}}, {"sun_color", {1, 0.9f, 0.7f}}}},
		{"Pixel retro", {{"sky_stylize", {1}}, {"sky_pixel", {5}}, {"sky_steps", {9}}, {"zenith_color", {0.16f, 0.4f, 0.85f}}, {"horizon_color", {0.6f, 0.86f, 0.95f}}, {"cloud_cover", {0.5f}}, {"cloud_bands", {3}}, {"cloud_softness", {0.02f}}, {"cloud_detail", {0.5f}}, {"cirrus_amount", none}, {"cloud_clearing", {5}}, {"cloud_shadow_color", {0.6f, 0.72f, 0.95f}}, {"sun_size", {6}}}},
		{"Acuarela", {{"sky_stylize", {1}}, {"zenith_color", {0.42f, 0.6f, 0.82f}}, {"horizon_color", {0.97f, 0.88f, 0.8f}}, {"cloud_softness", {0.85f}}, {"cloud_detail", {1.2f}}, {"cloud_cover", {0.55f}}, {"cloud_density", {0.5f}}, {"cloud_shadow_color", {0.7f, 0.68f, 0.85f}}, {"side_color", {0.95f, 0.65f, 0.65f}}, {"side_amount", {0.4f}}, {"puffs_amount", {0.45f}}, {"haze_amount", {0.35f}}, {"haze_color", {0.97f, 0.88f, 0.82f}}, {"cloud_clearing", {4}}}},
		{"Planeta alienígena", {{"sky_stylize", {0.85f}}, {"zenith_color", {0.25f, 0.1f, 0.42f}}, {"horizon_color", {0.95f, 0.55f, 0.6f}}, {"sunset_color", {0.3f, 0.95f, 0.8f}}, {"sun_elevation", {14}}, {"sun_size", {7}}, {"sun_color", {1, 0.75f, 0.7f}}, {"moon_size", {16}}, {"moon_elevation", {28}}, {"moon_azimuth", {-28}}, {"cloud_color", {1, 0.82f, 0.9f}}, {"cloud_shadow_color", {0.5f, 0.35f, 0.65f}}, {"cloud_cover", {0.4f}}, {"haze_color", {0.9f, 0.55f, 0.6f}}}},
	};
	organize(b.s);
	return b.s;
}

ParamSet makeSurfaceParams() {
	Builder b; b.s.id = "superficie";
	b.g("Estilo");
	b.f("stylize", "Realista → dibujo", 0, 0, 1, "0 = la luz se comporta como en la realidad. 1 = la luz va por bandas, como en un cómic.");
	b.f("band_count", "Número de bandas", 2, 1, 6, "Cuántos escalones hay entre luz y sombra.").type = Param::Int;
	b.f("band_softness", "Suavidad de las bandas", 0.12f, 0.01f, 1, "0 = corte seco, 1 = casi degradado.");
	b.c("shadow_color", "Color de la sombra", 0.32f, 0.34f, 0.55f, "En dibujo la sombra no es negra: un tono frío queda muy bien.");
	b.f("light_wrap", "Luz envolvente", 0.15f, 0, 1, "Deja que la luz pase un poco al lado oscuro.");
	b.c("lit_color", "Color de la zona con luz", 1, 1, 1, "Tiñe la parte iluminada en modo dibujo. Un tono cálido junto a una sombra fría da volumen (técnica Gooch).");
	b.f("shadow_size", "Tamaño de la sombra", 0, -0.6f, 0.8f, "Más alto = la sombra ocupa más parte del objeto.");
	b.f("view_light", "Luz desde la cámara", 0, 0, 1.2f, "La parte que miras se queda menos en sombra.");
	b.f("fill_light", "Luz de relleno", 1, 0, 1, "Luz del cielo que aclara las sombras. Bájala para tintas y cómic de mucho contraste.");
	b.f("outline_width", "Contorno", 0, 0, 0.08f, "Línea dibujada alrededor del objeto.").shader = false;
	b.c("outline_color", "Color del contorno", 0.08f, 0.06f, 0.1f, "").shader = false;
	b.g("Pinceladas y tramas");
	b.f("brush_strength", "Pinceladas en la sombra", 0, 0, 1.5f, "El borde entre luz y sombra se rompe como si estuviera pintado. Se nota con \"Realista → dibujo\" alto.");
	b.f("brush_scale", "Tamaño del trazo", 3, 0.5f, 15, "Más alto = trazos más pequeños.");
	b.f("brush_speed", "Trazo animado", 0, 0, 2, "Las pinceladas se mueven despacio, como en un dibujo vivo.");
	b.f("shade_pattern", "Trama en la sombra", 0, 0, 3, "Dibuja la sombra con puntos o rayas en vez de color liso (solo en modo dibujo).").type = Param::Choice;
	b.s.items.back().choices = {"Ninguna", "Puntos de cómic", "Rayas de tinta", "Lápiz"};
	b.f("shade_size", "Tamaño de la trama (píxeles)", 8, 3, 40, "");
	b.f("facets", "Caras planas (low poly)", 0, 0, 1, "Cada triángulo se ve plano. Pruébalo con la Gema o con tu modelo.");
	b.f("texel_size", "Tamaño de píxel", 0, 0, 0.5f, "Más de 0 = dibujo a cuadritos, estilo bloques.");
	b.g("Color y dibujo");
	b.c("base_color", "Color principal", 0.72f, 0.36f, 0.24f, "El color del objeto (albedo): lo que se ve con luz blanca.");
	b.c("second_color", "Color secundario", 0.3f, 0.16f, 0.12f, "Se mezcla según el patrón.");
	b.f("gradient_amount", "Degradado hacia abajo", 0, 0, 1, "Tiñe la parte baja: musgo en una piedra, tierra en un bloque...");
	b.c("gradient_color", "Color de abajo", 0.3f, 0.35f, 0.5f, "");
	b.f("gradient_height", "Altura del degradado", 2, 0.2f, 20, "Altura del objeto, en metros.");
	b.f("pattern_type", "Patrón", 1, 0, 8, "Dibujo generado por fórmula; no necesita texturas ni UV.").type = Param::Choice;
	b.s.items.back().choices = {"Liso", "Manchas", "Franjas", "Vetas (mármol, grietas)", "Cuadros", "Ladrillo", "Madera", "Tejido", "Células (escamas, cuero, grietas)"};
	b.f("pattern_scale", "Escala del patrón", 2.5f, 0.2f, 20, "Más alto = dibujo más pequeño.");
	b.f("pattern_contrast", "Contraste", 1.6f, 0.2f, 8, "Alto = bordes nítidos entre los dos colores.");
	b.f("pattern_warp", "Deformación", 0.6f, 0, 3, "Retuerce franjas y vetas para que parezcan naturales.");
	b.f("color_variation", "Variación de tono", 0.15f, 0, 1, "Pequeños cambios de brillo que quitan aspecto de plástico.");
	b.g("Reflejos");
	b.f("metalness", "Metal", 0, 0, 1, "0 = madera, piedra, plástico. 1 = metal: refleja con su propio color. Evita valores intermedios.");
	b.f("surface_roughness", "Rugosidad", 0.65f, 0.02f, 1, "0 = espejo, 1 = mate como la tiza. Es el ajuste que más cambia un material.");
	b.f("roughness_variation", "Variación de rugosidad", 0.15f, 0, 1, "Zonas más pulidas y más gastadas.");
	b.f("specular_level", "Fuerza del brillo", 0.5f, 0, 1.5f, "0,5 vale para casi todo lo que no es metal.");
	b.f("toon_highlight", "Brillo de dibujo", 0.3f, 0, 1, "Tamaño de la mancha blanca en modo dibujo.");
	b.f("brushed", "Cepillado", 0, 0, 1, "Estira el brillo en una dirección: acero cepillado, seda, discos de metal.");
	b.g("Capas encima");
	b.f("coat_strength", "Barniz", 0, 0, 1, "Capa transparente y brillante sobre el material: pintura de coche, madera barnizada, uñas, cerámica.");
	b.f("coat_roughness", "Rugosidad del barniz", 0.05f, 0, 1, "0 = recién pulido.");
	b.f("flake_strength", "Purpurina", 0, 0, 2, "Partículas que centellean: pintura metalizada, nieve al sol, arena.");
	b.f("flake_scale", "Finura de la purpurina", 90, 10, 300, "");
	b.c("flake_color", "Color de la purpurina", 1, 1, 1, "");
	b.f("sheen_strength", "Pelusa de tela", 0, 0, 1.5f, "La tela se aclara al mirarla de lado: terciopelo, algodón, melocotón.");
	b.c("sheen_color", "Color de la pelusa", 1, 0.95f, 0.9f, "");
	b.f("top_amount", "Nieve, musgo o polvo", 0, 0, 1, "Cubre lo que mira hacia arriba, aunque gires el objeto.");
	b.c("top_color", "Color de esa capa", 0.92f, 0.95f, 1, "Blanco = nieve, verde = musgo, ocre = polvo.");
	b.f("wetness", "Mojado", 0, 0, 1, "Oscurece el color y lo hace reflejar, como tras la lluvia.");
	b.g("Transparencia y disolver");
	b.f("transparency", "Transparencia", 0, 0, 1, "0 = sólido. En Godot los objetos transparentes cuestan más: úsala solo donde haga falta.");
	b.f("edge_opacity", "Bordes visibles", 0.7f, 0, 1, "El contorno se ve más que el centro, como en una burbuja.");
	b.f("dissolve_amount", "Disolver", 0, 0, 1, "Hace desaparecer el objeto a trozos. En tu juego, anima este valor de 0 a 1.");
	b.f("dissolve_scale", "Tamaño de los trozos", 3, 0.5f, 15, "Más alto = trozos más pequeños.");
	b.c("dissolve_color", "Color del borde quemado", 1, 0.45f, 0.1f, "");
	b.g("Relieve");
	b.f("bump_strength", "Fuerza", 0.5f, 0, 4, "Simula bultos cambiando la normal (hacia dónde 'mira' cada punto).");
	b.f("bump_scale", "Escala", 7, 0.5f, 40, "Más alto = grano más fino.");
	b.f("pattern_relief", "Relieve del patrón", 0, -2, 2, "Hunde (negativo) o levanta el patrón: por ejemplo, las juntas del ladrillo.");
	b.g("Efectos de luz");
	b.f("rim_strength", "Luz de borde", 0, 0, 4, "Ilumina el contorno (fresnel). Separa al personaje del fondo.");
	b.f("rim_power", "Finura del borde", 3, 0.5f, 10, "Más alto = línea más fina.");
	b.c("rim_color", "Color del borde", 0.8f, 0.9f, 1, "");
	b.f("iridescence", "Tornasol", 0, 0, 2, "Colores que cambian con el ángulo: pompas, cristal, nácar.");
	b.f("emission_strength", "Luz propia", 0, 0, 12, "El material brilla solo: lava, neones, magia.");
	b.c("emission_color", "Color de la luz propia", 1, 0.4f, 0.08f, "");
	b.f("emission_pattern", "Solo en el patrón", 1, 0, 1, "1 = brilla solo donde está el color secundario.");
	b.f("emission_pulse", "Latido", 0, 0, 1, "Hace que la luz suba y baje.");
	b.f("through_strength", "Luz a través", 0, 0, 3, "Luz que atraviesa: hojas, cera, piel, cristal fino.");
	b.c("through_color", "Color a través", 0.9f, 0.5f, 0.3f, "");
	b.f("scatter_amount", "Luz bajo la superficie", 0, 0, 1, "La luz entra y sale por otro lado y suaviza las sombras: piel, cera, leche, jade.");
	b.c("scatter_color", "Color bajo la superficie", 1, 0.35f, 0.2f, "En la piel, rojo: es el color de la sangre.");
	b.g("Movimiento");
	b.f("wind_strength", "Viento", 0, 0, 1, "Dobla la parte alta del objeto. Para hierba, hojas y telas.");
	b.f("wind_speed", "Velocidad", 1.8f, 0, 8, "");

	b.s.presets = {
		{"Roca realista", {{"base_color", {0.5f, 0.47f, 0.43f}}, {"second_color", {0.24f, 0.23f, 0.22f}}, {"surface_roughness", {0.88f}}, {"bump_strength", {1.8f}}, {"bump_scale", {4}}, {"pattern_scale", {1.6f}}, {"color_variation", {0.4f}}}},
		{"Oro", {{"base_color", {1, 0.77f, 0.34f}}, {"pattern_type", {0}}, {"metalness", {1}}, {"surface_roughness", {0.22f}}, {"roughness_variation", {0.25f}}, {"bump_strength", {0.08f}}, {"color_variation", {0}}}},
		{"Metal oxidado", {{"base_color", {0.55f, 0.55f, 0.57f}}, {"second_color", {0.45f, 0.2f, 0.08f}}, {"pattern_contrast", {3.5f}}, {"metalness", {0.6f}}, {"surface_roughness", {0.6f}}, {"roughness_variation", {0.6f}}, {"bump_strength", {0.9f}}, {"pattern_relief", {0.6f}}}},
		{"Mármol", {{"base_color", {0.92f, 0.91f, 0.89f}}, {"second_color", {0.42f, 0.42f, 0.46f}}, {"pattern_type", {3}}, {"pattern_scale", {1.3f}}, {"pattern_contrast", {0.9f}}, {"pattern_warp", {1.2f}}, {"surface_roughness", {0.18f}}, {"bump_strength", {0}}, {"color_variation", {0.05f}}}},
		{"Ladrillo", {{"base_color", {0.62f, 0.27f, 0.18f}}, {"second_color", {0.68f, 0.65f, 0.6f}}, {"pattern_type", {5}}, {"pattern_scale", {3}}, {"pattern_contrast", {1.5f}}, {"pattern_relief", {-0.6f}}, {"surface_roughness", {0.9f}}, {"bump_strength", {0.9f}}, {"bump_scale", {10}}, {"color_variation", {0.5f}}}},
		{"Aventura", {{"stylize", {1}}, {"base_color", {0.86f, 0.5f, 0.32f}}, {"second_color", {0.72f, 0.38f, 0.26f}}, {"pattern_contrast", {1.2f}}, {"band_count", {1}}, {"band_softness", {0.05f}}, {"shadow_color", {0.42f, 0.42f, 0.62f}}, {"shadow_size", {0.05f}}, {"brush_strength", {0.45f}}, {"brush_scale", {2.6f}}, {"brush_speed", {0.12f}}, {"view_light", {0.3f}}, {"rim_strength", {0.55f}}, {"rim_power", {1.6f}}, {"rim_color", {1, 0.93f, 0.72f}}, {"bump_strength", {0}}, {"toon_highlight", {0}}, {"color_variation", {0.1f}}}},
		{"Aventura: piedra", {{"stylize", {1}}, {"base_color", {0.62f, 0.6f, 0.56f}}, {"second_color", {0.46f, 0.47f, 0.48f}}, {"pattern_contrast", {2.5f}}, {"pattern_scale", {1.5f}}, {"band_count", {2}}, {"band_softness", {0.12f}}, {"shadow_color", {0.38f, 0.42f, 0.58f}}, {"brush_strength", {0.6f}}, {"brush_scale", {3.5f}}, {"view_light", {0.15f}}, {"rim_strength", {0.35f}}, {"rim_power", {1.8f}}, {"rim_color", {0.95f, 0.95f, 0.85f}}, {"bump_strength", {0.9f}}, {"bump_scale", {2.2f}}, {"toon_highlight", {0}}, {"gradient_amount", {0.55f}}, {"gradient_color", {0.36f, 0.46f, 0.24f}}}},
		{"Aventura: hoja", {{"stylize", {1}}, {"base_color", {0.5f, 0.74f, 0.24f}}, {"second_color", {0.34f, 0.6f, 0.2f}}, {"band_count", {2}}, {"band_softness", {0.2f}}, {"shadow_color", {0.25f, 0.46f, 0.45f}}, {"brush_strength", {0.4f}}, {"view_light", {0.35f}}, {"through_strength", {0.7f}}, {"through_color", {0.8f, 0.95f, 0.3f}}, {"wind_strength", {0.35f}}, {"rim_strength", {0.3f}}, {"rim_power", {1.5f}}, {"rim_color", {0.9f, 1, 0.6f}}, {"bump_strength", {0}}, {"toon_highlight", {0}}, {"gradient_amount", {0.6f}}, {"gradient_color", {0.12f, 0.38f, 0.24f}}}},
		{"Anime", {{"stylize", {1}}, {"base_color", {0.98f, 0.72f, 0.62f}}, {"pattern_type", {0}}, {"color_variation", {0}}, {"bump_strength", {0}}, {"band_count", {1}}, {"band_softness", {0.02f}}, {"shadow_color", {0.78f, 0.52f, 0.62f}}, {"shadow_size", {0.12f}}, {"rim_strength", {0.8f}}, {"rim_power", {1.4f}}, {"rim_color", {1, 0.96f, 0.9f}}, {"toon_highlight", {0.18f}}, {"outline_width", {0.012f}}, {"outline_color", {0.3f, 0.12f, 0.16f}}}},
		{"Cómic (puntos)", {{"stylize", {1}}, {"base_color", {0.98f, 0.8f, 0.12f}}, {"pattern_type", {0}}, {"color_variation", {0}}, {"bump_strength", {0}}, {"shade_pattern", {1}}, {"shade_size", {9}}, {"shadow_color", {0.86f, 0.2f, 0.12f}}, {"outline_width", {0.03f}}, {"outline_color", {0.02f, 0.02f, 0.04f}}, {"toon_highlight", {0.25f}}, {"fill_light", {0.35f}}}},
		{"Manga (tinta)", {{"stylize", {1}}, {"base_color", {0.96f, 0.96f, 0.94f}}, {"pattern_type", {0}}, {"color_variation", {0}}, {"bump_strength", {0}}, {"shade_pattern", {2}}, {"shade_size", {7}}, {"shadow_color", {0.02f, 0.02f, 0.03f}}, {"fill_light", {0.05f}}, {"outline_width", {0.028f}}, {"outline_color", {0, 0, 0}}, {"toon_highlight", {0}}}},
		{"Boceto a lápiz", {{"stylize", {1}}, {"base_color", {0.93f, 0.9f, 0.83f}}, {"second_color", {0.86f, 0.83f, 0.76f}}, {"bump_strength", {0.5f}}, {"bump_scale", {3}}, {"shade_pattern", {3}}, {"shade_size", {7}}, {"shadow_color", {0.2f, 0.18f, 0.2f}}, {"fill_light", {0.15f}}, {"outline_width", {0.014f}}, {"outline_color", {0.22f, 0.2f, 0.22f}}, {"toon_highlight", {0}}}},
		{"Acuarela", {{"stylize", {1}}, {"base_color", {0.55f, 0.75f, 0.86f}}, {"second_color", {0.86f, 0.66f, 0.8f}}, {"pattern_scale", {1.1f}}, {"pattern_contrast", {1.8f}}, {"band_count", {3}}, {"band_softness", {0.9f}}, {"shadow_color", {0.5f, 0.48f, 0.78f}}, {"brush_strength", {0.9f}}, {"brush_scale", {1.6f}}, {"color_variation", {0.5f}}, {"bump_strength", {0}}, {"toon_highlight", {0}}, {"rim_strength", {0.3f}}, {"rim_power", {1.2f}}, {"rim_color", {1, 1, 1}}, {"fill_light", {0.8f}}}},
		{"Low poly", {{"stylize", {0.35f}}, {"facets", {1}}, {"base_color", {0.36f, 0.72f, 0.62f}}, {"pattern_type", {0}}, {"color_variation", {0}}, {"bump_strength", {0}}, {"band_count", {4}}, {"shadow_color", {0.3f, 0.36f, 0.6f}}, {"surface_roughness", {0.9f}}, {"toon_highlight", {0}}, {"gradient_amount", {0.7f}}, {"gradient_color", {0.2f, 0.35f, 0.6f}}}},
		{"Bloques (pixel)", {{"stylize", {0.6f}}, {"texel_size", {0.125f}}, {"base_color", {0.42f, 0.68f, 0.28f}}, {"second_color", {0.3f, 0.54f, 0.2f}}, {"pattern_scale", {9}}, {"pattern_contrast", {2.5f}}, {"color_variation", {0.7f}}, {"bump_strength", {0}}, {"band_count", {3}}, {"surface_roughness", {1}}, {"toon_highlight", {0}}, {"gradient_amount", {1}}, {"gradient_color", {0.45f, 0.3f, 0.18f}}, {"gradient_height", {1}}}},
		{"Arcilla", {{"stylize", {0.3f}}, {"base_color", {0.9f, 0.42f, 0.36f}}, {"pattern_type", {0}}, {"light_wrap", {0.6f}}, {"band_count", {5}}, {"band_softness", {1}}, {"shadow_color", {0.6f, 0.3f, 0.42f}}, {"bump_strength", {0.9f}}, {"bump_scale", {2.4f}}, {"surface_roughness", {0.7f}}, {"through_strength", {0.3f}}, {"through_color", {1, 0.4f, 0.3f}}, {"color_variation", {0.12f}}}},
		{"Juguete de vinilo", {{"stylize", {0.45f}}, {"base_color", {0.2f, 0.62f, 0.95f}}, {"pattern_type", {0}}, {"color_variation", {0}}, {"bump_strength", {0}}, {"surface_roughness", {0.22f}}, {"specular_level", {1}}, {"toon_highlight", {0.45f}}, {"light_wrap", {0.4f}}, {"shadow_color", {0.25f, 0.3f, 0.75f}}, {"band_softness", {0.8f}}, {"rim_strength", {0.4f}}, {"rim_color", {0.7f, 0.95f, 1}}}},
		{"Cristal mágico", {{"stylize", {0.5f}}, {"facets", {1}}, {"base_color", {0.45f, 0.3f, 0.85f}}, {"second_color", {0.7f, 0.5f, 1}}, {"pattern_contrast", {1}}, {"surface_roughness", {0.1f}}, {"bump_strength", {0}}, {"iridescence", {1.1f}}, {"rim_strength", {1.4f}}, {"rim_power", {2}}, {"rim_color", {0.75f, 0.6f, 1}}, {"emission_strength", {0.5f}}, {"emission_color", {0.5f, 0.2f, 1}}, {"emission_pattern", {0.3f}}, {"emission_pulse", {0.4f}}, {"through_strength", {1}}, {"through_color", {0.8f, 0.4f, 1}}}},
		{"Neón", {{"stylize", {0.8f}}, {"base_color", {0.06f, 0.03f, 0.14f}}, {"second_color", {0.1f, 0.05f, 0.2f}}, {"pattern_type", {4}}, {"pattern_scale", {3}}, {"bump_strength", {0}}, {"shadow_color", {0.1f, 0.05f, 0.3f}}, {"rim_strength", {3}}, {"rim_power", {1.8f}}, {"rim_color", {1, 0.1f, 0.75f}}, {"emission_strength", {0.25f}}, {"emission_color", {0.1f, 0.7f, 1}}, {"fill_light", {0.4f}}, {"toon_highlight", {0.1f}}}},
		{"Oro de dibujo", {{"stylize", {1}}, {"base_color", {1, 0.74f, 0.16f}}, {"pattern_type", {0}}, {"color_variation", {0}}, {"bump_strength", {0}}, {"band_count", {3}}, {"band_softness", {0.06f}}, {"shadow_color", {0.72f, 0.34f, 0.16f}}, {"toon_highlight", {0.6f}}, {"specular_level", {1.2f}}, {"rim_strength", {0.9f}}, {"rim_power", {1.6f}}, {"rim_color", {1, 0.95f, 0.6f}}, {"outline_width", {0.018f}}, {"outline_color", {0.32f, 0.14f, 0.04f}}}},
		{"Dibujo animado", {{"stylize", {1}}, {"base_color", {0.95f, 0.45f, 0.3f}}, {"pattern_type", {0}}, {"bump_strength", {0}}, {"color_variation", {0}}, {"outline_width", {0.022f}}, {"rim_strength", {0.35f}}, {"rim_color", {1, 0.85f, 0.7f}}, {"band_softness", {0.04f}}}},
		{"Pintado a mano", {{"stylize", {0.75f}}, {"base_color", {0.38f, 0.62f, 0.4f}}, {"second_color", {0.2f, 0.42f, 0.4f}}, {"pattern_scale", {1.8f}}, {"pattern_contrast", {2.5f}}, {"band_count", {3}}, {"band_softness", {0.5f}}, {"bump_strength", {0.7f}}, {"bump_scale", {3}}, {"rim_strength", {0.5f}}, {"color_variation", {0.35f}}}},
		{"Lava", {{"base_color", {0.1f, 0.08f, 0.08f}}, {"second_color", {0.7f, 0.2f, 0.05f}}, {"pattern_type", {3}}, {"pattern_scale", {1.8f}}, {"pattern_contrast", {1.6f}}, {"pattern_warp", {1}}, {"emission_strength", {2.6f}}, {"emission_pulse", {0.35f}}, {"pattern_relief", {-0.8f}}, {"bump_strength", {1.4f}}, {"surface_roughness", {0.95f}}}},
		{"Hoja / planta", {{"base_color", {0.3f, 0.5f, 0.14f}}, {"second_color", {0.16f, 0.34f, 0.1f}}, {"through_strength", {1.6f}}, {"through_color", {0.65f, 0.85f, 0.2f}}, {"light_wrap", {0.4f}}, {"wind_strength", {0.35f}}, {"surface_roughness", {0.55f}}}},
		{"Holograma", {{"stylize", {0.3f}}, {"base_color", {0.02f, 0.06f, 0.1f}}, {"second_color", {0.05f, 0.4f, 0.6f}}, {"pattern_type", {2}}, {"pattern_scale", {9}}, {"pattern_warp", {0}}, {"pattern_contrast", {3}}, {"rim_strength", {2.5f}}, {"rim_color", {0.2f, 0.85f, 1}}, {"emission_strength", {1.2f}}, {"emission_color", {0.1f, 0.7f, 1}}, {"emission_pulse", {0.4f}}, {"bump_strength", {0}}, {"transparency", {0.7f}}, {"edge_opacity", {1}}}},
		{"Acero cepillado", {{"base_color", {0.62f, 0.63f, 0.65f}}, {"second_color", {0.5f, 0.51f, 0.53f}}, {"pattern_type", {2}}, {"pattern_scale", {20}}, {"pattern_warp", {2.5f}}, {"pattern_contrast", {0.5f}}, {"metalness", {1}}, {"surface_roughness", {0.32f}}, {"roughness_variation", {0.1f}}, {"brushed", {0.9f}}, {"bump_strength", {0.05f}}, {"color_variation", {0}}}},
		{"Cromo", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.9f, 0.91f, 0.93f}}, {"metalness", {1}}, {"surface_roughness", {0.04f}}, {"roughness_variation", {0}}, {"bump_strength", {0}}}},
		{"Cobre con pátina", {{"base_color", {0.8f, 0.42f, 0.28f}}, {"second_color", {0.28f, 0.56f, 0.48f}}, {"pattern_scale", {1.7f}}, {"pattern_contrast", {3}}, {"metalness", {0.55f}}, {"surface_roughness", {0.45f}}, {"roughness_variation", {0.4f}}, {"bump_strength", {0.6f}}, {"pattern_relief", {0.3f}}}},
		{"Pintura de coche", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.5f, 0.02f, 0.03f}}, {"metalness", {0.35f}}, {"surface_roughness", {0.42f}}, {"roughness_variation", {0}}, {"bump_strength", {0}}, {"coat_strength", {1}}, {"coat_roughness", {0.03f}}, {"flake_strength", {0.35f}}, {"flake_scale", {130}}, {"flake_color", {1, 0.55f, 0.5f}}}},
		{"Hormigón", {{"base_color", {0.58f, 0.57f, 0.55f}}, {"second_color", {0.45f, 0.45f, 0.44f}}, {"pattern_scale", {1.2f}}, {"pattern_contrast", {1}}, {"surface_roughness", {0.93f}}, {"bump_strength", {0.3f}}, {"bump_scale", {14}}, {"color_variation", {0.25f}}, {"specular_level", {0.35f}}}},
		{"Asfalto mojado", {{"base_color", {0.13f, 0.13f, 0.14f}}, {"second_color", {0.07f, 0.07f, 0.075f}}, {"pattern_scale", {14}}, {"pattern_contrast", {3}}, {"surface_roughness", {0.92f}}, {"bump_strength", {0.6f}}, {"bump_scale", {22}}, {"wetness", {0.75f}}}},
		{"Adoquín", {{"base_color", {0.5f, 0.48f, 0.45f}}, {"second_color", {0.16f, 0.15f, 0.13f}}, {"pattern_type", {8}}, {"pattern_scale", {3}}, {"pattern_contrast", {1.6f}}, {"pattern_warp", {0.3f}}, {"pattern_relief", {-0.7f}}, {"surface_roughness", {0.85f}}, {"bump_strength", {1.3f}}, {"bump_scale", {8}}, {"color_variation", {0.5f}}}},
		{"Roca nevada", {{"base_color", {0.38f, 0.37f, 0.37f}}, {"second_color", {0.2f, 0.2f, 0.21f}}, {"surface_roughness", {0.88f}}, {"bump_strength", {1.8f}}, {"bump_scale", {4}}, {"pattern_scale", {1.6f}}, {"top_amount", {0.6f}}, {"color_variation", {0.4f}}}},
		{"Roca con musgo", {{"base_color", {0.44f, 0.42f, 0.38f}}, {"second_color", {0.23f, 0.23f, 0.21f}}, {"surface_roughness", {0.9f}}, {"bump_strength", {1.8f}}, {"bump_scale", {4}}, {"pattern_scale", {1.6f}}, {"top_amount", {0.62f}}, {"top_color", {0.24f, 0.36f, 0.1f}}, {"color_variation", {0.4f}}}},
		{"Madera", {{"base_color", {0.68f, 0.46f, 0.27f}}, {"second_color", {0.27f, 0.14f, 0.06f}}, {"pattern_type", {6}}, {"pattern_scale", {1.5f}}, {"pattern_contrast", {2.2f}}, {"pattern_warp", {0.7f}}, {"surface_roughness", {0.7f}}, {"bump_strength", {0.1f}}, {"bump_scale", {9}}, {"pattern_relief", {-0.1f}}, {"color_variation", {0.15f}}}},
		{"Madera barnizada", {{"base_color", {0.55f, 0.27f, 0.1f}}, {"second_color", {0.22f, 0.08f, 0.03f}}, {"pattern_type", {6}}, {"pattern_scale", {1.6f}}, {"pattern_contrast", {2}}, {"surface_roughness", {0.55f}}, {"bump_strength", {0.05f}}, {"coat_strength", {1}}, {"coat_roughness", {0.08f}}, {"color_variation", {0.1f}}}},
		{"Cuero", {{"base_color", {0.36f, 0.17f, 0.08f}}, {"second_color", {0.17f, 0.07f, 0.03f}}, {"pattern_type", {8}}, {"pattern_scale", {13}}, {"pattern_contrast", {1}}, {"pattern_warp", {0.8f}}, {"pattern_relief", {-0.35f}}, {"surface_roughness", {0.48f}}, {"roughness_variation", {0.3f}}, {"bump_strength", {0.8f}}, {"bump_scale", {6}}, {"color_variation", {0.25f}}}},
		{"Tela de algodón", {{"base_color", {0.32f, 0.42f, 0.58f}}, {"second_color", {0.17f, 0.24f, 0.36f}}, {"pattern_type", {7}}, {"pattern_scale", {8}}, {"pattern_contrast", {1}}, {"pattern_relief", {-0.3f}}, {"surface_roughness", {1}}, {"specular_level", {0.2f}}, {"bump_strength", {0.6f}}, {"bump_scale", {6}}, {"sheen_strength", {0.35f}}, {"sheen_color", {0.75f, 0.8f, 0.9f}}, {"color_variation", {0.1f}}}},
		{"Terciopelo", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.32f, 0.01f, 0.05f}}, {"surface_roughness", {1}}, {"specular_level", {0.1f}}, {"bump_strength", {0.35f}}, {"bump_scale", {3}}, {"sheen_strength", {1.1f}}, {"sheen_color", {1, 0.3f, 0.4f}}}},
		{"Seda", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.72f, 0.6f, 0.42f}}, {"surface_roughness", {0.38f}}, {"specular_level", {1.3f}}, {"brushed", {0.65f}}, {"bump_strength", {0.7f}}, {"bump_scale", {1.6f}}, {"sheen_strength", {0.35f}}, {"sheen_color", {1, 0.9f, 0.75f}}, {"metalness", {0.25f}}}},
		{"Piel", {{"base_color", {0.84f, 0.66f, 0.57f}}, {"second_color", {0.76f, 0.53f, 0.46f}}, {"pattern_scale", {2.2f}}, {"pattern_contrast", {0.8f}}, {"surface_roughness", {0.48f}}, {"roughness_variation", {0.2f}}, {"specular_level", {0.4f}}, {"bump_strength", {0.06f}}, {"bump_scale", {22}}, {"scatter_amount", {0.45f}}, {"through_strength", {0.15f}}, {"through_color", {1, 0.25f, 0.12f}}, {"color_variation", {0.08f}}, {"sheen_strength", {0.12f}}, {"sheen_color", {1, 0.8f, 0.7f}}, {"scatter_color", {1, 0.3f, 0.2f}}}},
		{"Cera", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.93f, 0.83f, 0.62f}}, {"surface_roughness", {0.42f}}, {"bump_strength", {0.3f}}, {"bump_scale", {2.5f}}, {"scatter_amount", {1}}, {"scatter_color", {1, 0.6f, 0.25f}}, {"through_strength", {0.8f}}, {"through_color", {1, 0.6f, 0.2f}}}},
		{"Jade", {{"base_color", {0.2f, 0.55f, 0.36f}}, {"second_color", {0.42f, 0.72f, 0.52f}}, {"pattern_type", {3}}, {"pattern_scale", {1.1f}}, {"pattern_contrast", {0.7f}}, {"pattern_warp", {1.4f}}, {"surface_roughness", {0.16f}}, {"bump_strength", {0}}, {"scatter_amount", {0.9f}}, {"scatter_color", {0.2f, 0.9f, 0.45f}}, {"through_strength", {0.7f}}, {"through_color", {0.3f, 1, 0.5f}}}},
		{"Nieve", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.93f, 0.95f, 1}}, {"surface_roughness", {0.9f}}, {"specular_level", {0.4f}}, {"bump_strength", {0.8f}}, {"bump_scale", {5}}, {"flake_strength", {0.9f}}, {"flake_scale", {110}}, {"scatter_amount", {0.6f}}, {"scatter_color", {0.35f, 0.6f, 1}}}},
		{"Hielo", {{"base_color", {0.62f, 0.82f, 0.92f}}, {"second_color", {0.9f, 0.97f, 1}}, {"pattern_type", {3}}, {"pattern_scale", {1.4f}}, {"pattern_contrast", {0.9f}}, {"pattern_warp", {1.5f}}, {"surface_roughness", {0.09f}}, {"specular_level", {0.6f}}, {"bump_strength", {0.35f}}, {"bump_scale", {3}}, {"transparency", {0.45f}}, {"edge_opacity", {0.9f}}, {"through_strength", {0.9f}}, {"through_color", {0.4f, 0.8f, 1}}, {"scatter_amount", {0.7f}}, {"scatter_color", {0.3f, 0.7f, 1}}}},
		{"Arena", {{"base_color", {0.83f, 0.68f, 0.44f}}, {"second_color", {0.7f, 0.54f, 0.32f}}, {"pattern_type", {2}}, {"pattern_scale", {3}}, {"pattern_warp", {0.9f}}, {"pattern_contrast", {0.6f}}, {"pattern_relief", {0.35f}}, {"surface_roughness", {0.95f}}, {"bump_strength", {0.7f}}, {"bump_scale", {30}}, {"flake_strength", {0.25f}}, {"flake_scale", {160}}, {"flake_color", {1, 0.9f, 0.7f}}}},
		{"Barro mojado", {{"base_color", {0.33f, 0.22f, 0.13f}}, {"second_color", {0.2f, 0.13f, 0.08f}}, {"pattern_scale", {2}}, {"surface_roughness", {0.85f}}, {"bump_strength", {1.8f}}, {"bump_scale", {4.5f}}, {"wetness", {0.8f}}, {"color_variation", {0.3f}}}},
		{"Cristal", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.75f, 0.88f, 0.9f}}, {"surface_roughness", {0.02f}}, {"roughness_variation", {0}}, {"specular_level", {0.6f}}, {"bump_strength", {0}}, {"transparency", {0.92f}}, {"edge_opacity", {0.55f}}}},
		{"Plástico", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.85f, 0.12f, 0.08f}}, {"surface_roughness", {0.3f}}, {"roughness_variation", {0.05f}}, {"bump_strength", {0.05f}}, {"bump_scale", {20}}}},
		{"Goma", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.05f, 0.05f, 0.055f}}, {"surface_roughness", {0.8f}}, {"specular_level", {0.4f}}, {"bump_strength", {0.35f}}, {"bump_scale", {30}}}},
		{"Cerámica esmaltada", {{"base_color", {0.13f, 0.36f, 0.5f}}, {"second_color", {0.2f, 0.52f, 0.58f}}, {"pattern_scale", {1.5f}}, {"pattern_contrast", {1}}, {"surface_roughness", {0.6f}}, {"bump_strength", {0.25f}}, {"bump_scale", {3}}, {"coat_strength", {1}}, {"coat_roughness", {0.04f}}, {"gradient_amount", {0.7f}}, {"gradient_color", {0.72f, 0.5f, 0.32f}}, {"color_variation", {0.05f}}}},
		{"Perla", {{"pattern_type", {0}}, {"color_variation", {0}}, {"base_color", {0.93f, 0.88f, 0.85f}}, {"surface_roughness", {0.25f}}, {"bump_strength", {0}}, {"coat_strength", {0.8f}}, {"coat_roughness", {0.1f}}, {"iridescence", {0.22f}}, {"scatter_amount", {0.5f}}, {"scatter_color", {1, 0.75f, 0.75f}}}},
		{"Frío y cálido (Gooch)", {{"pattern_type", {0}}, {"color_variation", {0}}, {"stylize", {1}}, {"base_color", {0.86f, 0.84f, 0.8f}}, {"band_count", {1}}, {"band_softness", {1}}, {"light_wrap", {1}}, {"lit_color", {1, 0.86f, 0.6f}}, {"shadow_color", {0.28f, 0.38f, 0.8f}}, {"bump_strength", {0}}, {"toon_highlight", {0.2f}}, {"outline_width", {0.014f}}, {"outline_color", {0.1f, 0.1f, 0.2f}}, {"fill_light", {0.4f}}}},
		{"Héroe ilustrado", {{"pattern_type", {0}}, {"color_variation", {0}}, {"stylize", {0.85f}}, {"base_color", {0.72f, 0.24f, 0.16f}}, {"band_count", {2}}, {"band_softness", {0.7f}}, {"light_wrap", {0.5f}}, {"lit_color", {1, 0.93f, 0.82f}}, {"shadow_color", {0.36f, 0.3f, 0.52f}}, {"bump_strength", {0}}, {"rim_strength", {0.8f}}, {"rim_power", {2}}, {"rim_color", {1, 0.9f, 0.75f}}, {"toon_highlight", {0.15f}}, {"surface_roughness", {0.5f}}}},
		{"Tres tonos", {{"pattern_type", {0}}, {"color_variation", {0}}, {"stylize", {1}}, {"base_color", {0.35f, 0.68f, 0.92f}}, {"band_count", {2}}, {"band_softness", {0.02f}}, {"shadow_color", {0.34f, 0.32f, 0.66f}}, {"bump_strength", {0}}, {"toon_highlight", {0.3f}}, {"fill_light", {0.7f}}}},
		{"Pop azul (puntos)", {{"pattern_type", {0}}, {"color_variation", {0}}, {"stylize", {1}}, {"base_color", {0.35f, 0.8f, 0.95f}}, {"bump_strength", {0}}, {"shade_pattern", {1}}, {"shade_size", {11}}, {"shadow_color", {0.12f, 0.12f, 0.5f}}, {"lit_color", {1, 1, 1}}, {"outline_width", {0.026f}}, {"outline_color", {0.05f, 0.02f, 0.2f}}, {"toon_highlight", {0.3f}}, {"fill_light", {0.4f}}}},
		{"Grabado antiguo", {{"stylize", {1}}, {"base_color", {0.93f, 0.85f, 0.68f}}, {"second_color", {0.86f, 0.76f, 0.57f}}, {"pattern_contrast", {1}}, {"color_variation", {0.15f}}, {"bump_strength", {0.6f}}, {"bump_scale", {3}}, {"shade_pattern", {2}}, {"shade_size", {5}}, {"shadow_color", {0.22f, 0.12f, 0.06f}}, {"fill_light", {0.12f}}, {"outline_width", {0.012f}}, {"outline_color", {0.2f, 0.1f, 0.05f}}, {"toon_highlight", {0}}}},
		{"Madera de dibujo", {{"stylize", {1}}, {"base_color", {0.85f, 0.56f, 0.3f}}, {"second_color", {0.62f, 0.35f, 0.17f}}, {"pattern_type", {6}}, {"pattern_scale", {1.1f}}, {"pattern_contrast", {3}}, {"pattern_warp", {0.5f}}, {"band_count", {2}}, {"band_softness", {0.15f}}, {"shadow_color", {0.5f, 0.36f, 0.5f}}, {"bump_strength", {0}}, {"rim_strength", {0.35f}}, {"rim_power", {1.8f}}, {"rim_color", {1, 0.9f, 0.7f}}, {"toon_highlight", {0}}, {"color_variation", {0.1f}}}},
		{"Nieve de dibujo", {{"stylize", {1}}, {"base_color", {0.45f, 0.42f, 0.52f}}, {"second_color", {0.36f, 0.34f, 0.45f}}, {"pattern_contrast", {2}}, {"band_count", {2}}, {"band_softness", {0.12f}}, {"shadow_color", {0.45f, 0.52f, 0.85f}}, {"top_amount", {0.5f}}, {"top_color", {0.95f, 0.98f, 1}}, {"bump_strength", {0.4f}}, {"bump_scale", {2.5f}}, {"rim_strength", {0.4f}}, {"rim_power", {1.7f}}, {"rim_color", {0.85f, 0.95f, 1}}, {"toon_highlight", {0}}}},
		{"Escamas de dragón", {{"stylize", {0.45f}}, {"base_color", {0.14f, 0.45f, 0.3f}}, {"second_color", {0.03f, 0.12f, 0.12f}}, {"pattern_type", {8}}, {"pattern_scale", {5}}, {"pattern_contrast", {1.6f}}, {"pattern_warp", {0}}, {"pattern_relief", {-0.8f}}, {"bump_strength", {1.4f}}, {"bump_scale", {2}}, {"surface_roughness", {0.3f}}, {"shadow_color", {0.2f, 0.25f, 0.5f}}, {"iridescence", {0.08f}}, {"rim_strength", {0.25f}}, {"rim_color", {0.5f, 1, 0.7f}}, {"band_count", {3}}, {"band_softness", {0.4f}}, {"gradient_amount", {0.6f}}, {"gradient_color", {0.6f, 0.5f, 0.15f}}}},
		{"Hielo de dibujo", {{"pattern_type", {0}}, {"color_variation", {0}}, {"stylize", {0.8f}}, {"facets", {1}}, {"base_color", {0.55f, 0.86f, 1}}, {"band_count", {3}}, {"band_softness", {0.1f}}, {"shadow_color", {0.32f, 0.45f, 0.92f}}, {"bump_strength", {0}}, {"rim_strength", {1.2f}}, {"rim_power", {1.5f}}, {"rim_color", {0.9f, 1, 1}}, {"through_strength", {0.8f}}, {"through_color", {0.4f, 0.9f, 1}}, {"toon_highlight", {0.5f}}, {"transparency", {0.25f}}, {"edge_opacity", {1}}}},
		{"Gelatina (slime)", {{"pattern_type", {0}}, {"color_variation", {0}}, {"stylize", {0.55f}}, {"base_color", {0.35f, 0.9f, 0.35f}}, {"band_softness", {0.9f}}, {"light_wrap", {0.8f}}, {"shadow_color", {0.1f, 0.5f, 0.4f}}, {"bump_strength", {0.25f}}, {"bump_scale", {2}}, {"surface_roughness", {0.1f}}, {"specular_level", {1.2f}}, {"toon_highlight", {0.35f}}, {"transparency", {0.4f}}, {"edge_opacity", {1}}, {"through_strength", {1.3f}}, {"through_color", {0.6f, 1, 0.3f}}, {"rim_strength", {0.6f}}, {"rim_power", {2}}, {"rim_color", {0.7f, 1, 0.5f}}, {"coat_strength", {0.6f}}}},
		{"Consola antigua", {{"stylize", {0.7f}}, {"texel_size", {0.07f}}, {"facets", {1}}, {"base_color", {0.62f, 0.5f, 0.36f}}, {"second_color", {0.4f, 0.3f, 0.24f}}, {"pattern_scale", {4}}, {"pattern_contrast", {2}}, {"band_count", {4}}, {"band_softness", {0.02f}}, {"shadow_color", {0.35f, 0.32f, 0.42f}}, {"surface_roughness", {1}}, {"specular_level", {0}}, {"toon_highlight", {0}}, {"bump_strength", {0}}, {"color_variation", {0.5f}}}},
		{"Campo de fuerza", {{"stylize", {0.3f}}, {"base_color", {0.05f, 0.3f, 0.5f}}, {"second_color", {0.1f, 0.7f, 1}}, {"pattern_type", {8}}, {"pattern_scale", {3.5f}}, {"pattern_warp", {0}}, {"pattern_contrast", {2}}, {"bump_strength", {0}}, {"surface_roughness", {0.2f}}, {"transparency", {0.9f}}, {"edge_opacity", {0.6f}}, {"rim_strength", {2.5f}}, {"rim_power", {2.2f}}, {"rim_color", {0.15f, 0.7f, 1}}, {"emission_strength", {2}}, {"emission_color", {0.1f, 0.6f, 1}}, {"emission_pulse", {0.5f}}, {"color_variation", {0}}}},
		{"Fantasma", {{"pattern_type", {0}}, {"color_variation", {0}}, {"stylize", {0.6f}}, {"base_color", {0.7f, 0.9f, 1}}, {"bump_strength", {0.4f}}, {"bump_scale", {2}}, {"band_softness", {1}}, {"shadow_color", {0.4f, 0.5f, 0.9f}}, {"transparency", {0.75f}}, {"edge_opacity", {0.8f}}, {"rim_strength", {1.3f}}, {"rim_power", {1.8f}}, {"rim_color", {0.6f, 0.9f, 1}}, {"emission_strength", {0.25f}}, {"emission_color", {0.4f, 0.7f, 1}}, {"emission_pattern", {0}}, {"wind_strength", {0.25f}}, {"toon_highlight", {0}}, {"gradient_amount", {0.8f}}, {"gradient_color", {0.25f, 0.35f, 0.8f}}}},
		{"Disolver", {{"stylize", {0.5f}}, {"base_color", {0.42f, 0.4f, 0.5f}}, {"second_color", {0.26f, 0.24f, 0.34f}}, {"band_count", {3}}, {"band_softness", {0.3f}}, {"bump_strength", {0.5f}}, {"dissolve_amount", {0.42f}}, {"dissolve_scale", {2.6f}}, {"toon_highlight", {0.1f}}, {"rim_strength", {0.3f}}}},
	};
	organize(b.s);
	return b.s;
}

ParamSet makeWaterParams() {
	Builder b; b.s.id = "agua";
	b.g("Color y transparencia");
	b.c("shallow_color", "Color en lo poco profundo", 0.25f, 0.62f, 0.62f, "Tono del agua cuando hay poco fondo.");
	b.c("deep_color", "Color en lo profundo", 0.02f, 0.2f, 0.32f, "Tono donde ya no se ve el fondo.");
	b.f("clarity", "Transparencia (m)", 5, 0.1f, 30, "Cuántos metros de agua atraviesa la luz. 0,3 = barro, 5 = lago, 20 = piscina.");
	b.f("color_depth", "Paso a color profundo (m)", 3.5f, 0.2f, 20, "A qué profundidad cambia del primer color al segundo.");
	b.f("refraction", "Refracción", 0.5f, 0, 2, "Cuánto se deforma lo que está debajo.");
	b.f("reflection", "Reflejo", 1, 0, 1.5f, "Cuánto refleja el cielo, sobre todo mirando de lado.");
	b.f("water_roughness", "Rugosidad", 0.05f, 0.01f, 1, "0 = espejo perfecto.");
	b.f("sun_glints", "Destellos del sol", 1, 0, 4, "Brillos del sol en la superficie.");
	b.f("wave_glow", "Luz a través de la ola", 0.5f, 0, 3, "Las crestas se iluminan cuando el sol queda detrás.");
	b.g("Estilo");
	b.f("water_stylize", "Realista → dibujo", 0, 0, 1, "0 = agua real. 1 = colores planos, espuma nítida y brillos recortados.");
	b.f("depth_steps", "Escalones de color", 3, 1, 8, "Franjas de color según la profundidad (solo en modo dibujo).").type = Param::Int;
	b.f("low_poly", "Caras planas (low poly)", 0, 0, 1, "Superficie a triángulos, estilo low poly.");
	b.f("pixel_size", "Tamaño de píxel (m)", 0, 0, 0.5f, "Más de 0 = agua pixelada, estilo retro.");
	b.f("glow_strength", "Brillo propio", 0, 0, 6, "Agua mágica: la espuma y las líneas de luz brillan solas.");
	b.f("glow_base", "Brillo en todo el líquido", 0.06f, 0, 1, "0 = solo brillan la espuma y las líneas. Alto = lava o líquido radiactivo.");
	b.c("glow_color", "Color del brillo", 0.2f, 0.95f, 1, "");
	b.g("Olas");
	b.f("wave_height", "Altura (m)", 0.35f, 0, 4, "Altura de las olas grandes. 0 = agua quieta.");
	b.f("wave_length", "Distancia entre olas (m)", 9, 1, 80, "Olas largas = mar abierto. Cortas = viento sobre un lago.");
	b.f("wave_direction", "Dirección (°)", 25, -180, 180, "Hacia dónde avanzan.");
	b.f("wave_spread", "Desorden", 0.55f, 0, 1, "0 = todas en la misma dirección, 1 = mar revuelto.");
	b.f("wave_choppiness", "Crestas afiladas", 0.7f, 0, 1, "0 = redondas, 1 = picudas.");
	b.f("wave_speed", "Velocidad", 1, 0, 3, "1 = la velocidad que tendrían en la realidad.");
	b.g("Ondas y corriente");
	b.f("ripple_strength", "Fuerza de las ondas", 0.8f, 0, 4, "Rizado pequeño de la superficie.");
	b.f("ripple_scale", "Escala de las ondas", 1.5f, 0.2f, 8, "Más alto = ondas más pequeñas.");
	b.f("flow_speed", "Corriente (m/s)", 0.15f, 0, 5, "0 = lago, 1-3 = río. Arrastra las ondas, la espuma y los objetos.");
	b.f("flow_direction", "Dirección de la corriente (°)", 60, -180, 180, "");
	b.g("Espuma");
	b.c("foam_color", "Color", 0.95f, 0.98f, 1, "");
	b.f("shore_foam", "En orillas y objetos (m)", 0.5f, 0, 3, "Profundidad hasta la que aparece espuma alrededor de lo que toca el agua.");
	b.f("crest_foam", "En las crestas", 0.15f, 0, 1, "Borreguillos blancos en lo alto de las olas.");
	b.f("foam_scale", "Escala", 1.3f, 0.2f, 6, "Más alto = espuma y burbujas más pequeñas.");
	b.f("foam_lines", "Líneas en la superficie", 0, 0, 1, "Red de líneas blancas sobre el agua, como en los dibujos.");
	b.f("foam_bubbles", "Burbujas", 0.6f, 0, 1, "Burbujitas que se forman y estallan en la orilla, en las crestas y donde cae algo.");
	b.f("shore_wash", "Vaivén en la orilla", 0.6f, 0, 1, "La espuma avanza y se retira, como cuando rompe una ola pequeña.");
	b.g("Salpicaduras");
	b.f("splash", "Ondas al caer algo", 0.12f, 0, 0.6f, "Tamaño de los anillos que se abren cuando algo toca o cae al agua.").shader = false;
	b.f("splash_drops", "Gotas", 0.85f, 0, 1, "Cuántas gotas saltan. 0 = solo ondas. Cuanto más fuerte es el golpe, más gotas.");
	b.f("splash_height", "Altura de las gotas", 1, 0, 3, "Lo alto que salta el agua.");
	b.g("Luz en el fondo (cáusticas)");
	b.f("caustic_strength", "Fuerza", 1.1f, 0, 5, "Líneas de luz que bailan en el fondo, como en una piscina.");
	b.f("caustic_scale", "Escala", 0.75f, 0.1f, 4, "Más alto = red más fina.");
	b.f("caustic_speed", "Velocidad", 1, 0, 4, "");
	b.f("caustic_dispersion", "Arcoíris", 0.35f, 0, 2, "Separa los colores en los bordes de la luz.");
	b.g("Bajo el agua");
	b.c("under_color", "Color", 0.08f, 0.42f, 0.52f, "Color que lo envuelve todo cuando la cámara está dentro.");
	b.f("under_visibility", "Visibilidad (m)", 16, 1, 80, "Hasta dónde se ve buceando.");
	b.f("ray_strength", "Rayos de luz", 1, 0, 4, "Haces de sol que bajan desde la superficie.");
	b.f("under_distort", "Ondulación de la vista", 0.35f, 0, 2, "La imagen se mueve un poco, como al abrir los ojos bajo el agua.");
	b.g("Rendimiento");
	b.f("lod_distance", "Distancia con todo el detalle (m)", 40, 10, 300, "Más allá, el agua pasa poco a poco a una versión barata: sin luz en el fondo, sin gotas y con ondas simples. Bájala si va lento.");
	b.g("Física");
	b.f("buoyancy", "Flotación", 2, 0, 5, "1 = queda sumergido justo; 2 = medio cuerpo fuera; menos de 1 = se hunde.").shader = false;
	b.f("water_drag", "Resistencia", 1.5f, 0, 8, "Cuánto frena el agua a lo que se mueve dentro. Alto = agua espesa.").shader = false;
	b.g("Sonido");
	auto snd = [&](const char* k, const char* l, float v, const char* h) { b.f(k, l, v, 0, 1, h).shader = false; };
	snd("sonido_volumen", "Volumen general", 0.8f, "0 = agua muda. En Unity y Unreal no se exporta el sonido.");
	snd("sonido_olas", "Oleaje", 0.15f, "Masas de agua de mar abierto. Suena más con olas altas.");
	snd("sonido_chapoteo", "Chapoteo tranquilo", 0.6f, "Golpecitos de agua en calma: lagos, piscinas y muelles.");
	snd("sonido_orilla", "Orilla y rompiente", 0.35f, "Olas que llegan a la playa. Suena donde el agua toca tierra, cuando llega cada ola.");
	snd("sonido_corriente", "Corriente", 0, "Agua que corre: ríos y arroyos.");
	snd("sonido_burbujas", "Burbujas espesas", 0, "Para pantanos, ácido o lava.");
	snd("sonido_magia", "Campanitas", 0, "Notas suaves para agua mágica.");
	snd("sonido_ranas", "Ranas", 0.25f, "Un coro para toda el agua. Gasta mucho menos que un sonido por cada rana.");
	snd("sonido_golpes", "Cuando algo cae", 0.7f, "Chapuzones y toques. Más fuerte cuanto mayor es el golpe.");
	snd("sonido_bajo_agua", "Bajo el agua", 0.7f, "Rumor grave con la cámara dentro. Lo de fuera llega apagado.");
	b.f("sonido_tono", "Tono", 1, 0.4f, 1.6f, "Menos de 1 = más grave y espeso, como la lava. Más de 1 = más ligero.").shader = false;

	b.s.presets = {
		{"Lago", {}},
		{"Mar abierto", {{"shallow_color", {0.1f, 0.42f, 0.48f}}, {"deep_color", {0.01f, 0.1f, 0.2f}}, {"wave_height", {1.5f}}, {"wave_length", {24}}, {"crest_foam", {0.45f}}, {"clarity", {4}}, {"wave_glow", {1.1f}}, {"wave_choppiness", {0.95f}}, {"under_color", {0.03f, 0.28f, 0.42f}}}},
		{"Playa tropical", {{"shallow_color", {0.4f, 0.93f, 0.86f}}, {"deep_color", {0, 0.4f, 0.62f}}, {"clarity", {13}}, {"color_depth", {4.5f}}, {"wave_height", {0.25f}}, {"caustic_strength", {1.8f}}, {"under_color", {0.08f, 0.62f, 0.72f}}, {"under_visibility", {30}}, {"shore_foam", {0.55f}}}},
		{"Piscina", {{"foam_bubbles", {0.25f}}, {"shallow_color", {0.55f, 0.9f, 0.96f}}, {"deep_color", {0.1f, 0.6f, 0.82f}}, {"clarity", {25}}, {"color_depth", {9}}, {"wave_height", {0.03f}}, {"wave_length", {3}}, {"ripple_strength", {0.7f}}, {"shore_foam", {0}}, {"crest_foam", {0}}, {"flow_speed", {0}}, {"caustic_strength", {2.4f}}, {"under_color", {0.25f, 0.72f, 0.88f}}, {"under_visibility", {45}}}},
		{"Río", {{"flow_speed", {1.8f}}, {"wave_height", {0.1f}}, {"wave_length", {3.5f}}, {"ripple_strength", {1.8f}}, {"clarity", {2.5f}}, {"shallow_color", {0.32f, 0.52f, 0.42f}}, {"deep_color", {0.06f, 0.2f, 0.2f}}, {"shore_foam", {0.6f}}, {"under_color", {0.16f, 0.4f, 0.36f}}, {"under_visibility", {9}}}},
		{"Pantano", {{"clarity", {0.6f}}, {"color_depth", {0.8f}}, {"shallow_color", {0.33f, 0.36f, 0.15f}}, {"deep_color", {0.1f, 0.13f, 0.05f}}, {"wave_height", {0.02f}}, {"ripple_strength", {0.25f}}, {"flow_speed", {0.03f}}, {"shore_foam", {0.15f}}, {"foam_color", {0.72f, 0.75f, 0.55f}}, {"caustic_strength", {0.2f}}, {"under_color", {0.24f, 0.3f, 0.1f}}, {"under_visibility", {4}}, {"water_drag", {3}}}},
		{"Aventura (dibujo)", {{"water_stylize", {1}}, {"shallow_color", {0.36f, 0.88f, 0.95f}}, {"deep_color", {0.07f, 0.42f, 0.8f}}, {"clarity", {5}}, {"wave_height", {0.22f}}, {"shore_foam", {0.7f}}, {"crest_foam", {0.25f}}, {"foam_scale", {0.9f}}, {"foam_color", {1, 1, 1}}, {"ripple_strength", {0.35f}}, {"caustic_strength", {0.7f}}, {"caustic_scale", {0.5f}}, {"under_color", {0.1f, 0.55f, 0.85f}}, {"under_visibility", {24}}}},
		{"Mar de leyenda", {{"foam_scale", {0.65f}}, {"water_stylize", {1}}, {"foam_lines", {0.95f}}, {"shallow_color", {0.2f, 0.72f, 0.95f}}, {"deep_color", {0.02f, 0.3f, 0.78f}}, {"clarity", {2.5f}}, {"depth_steps", {2}}, {"wave_height", {0.35f}}, {"ripple_strength", {0.1f}}, {"crest_foam", {0}}, {"shore_foam", {0.8f}}, {"foam_color", {1, 1, 1}}, {"foam_bubbles", {0}}, {"caustic_strength", {0}}, {"sun_glints", {0.5f}}, {"reflection", {0.4f}}, {"under_color", {0.06f, 0.42f, 0.85f}}}},
		{"Cuento pintado", {{"water_stylize", {0.8f}}, {"foam_lines", {0.35f}}, {"shallow_color", {0.45f, 0.86f, 0.8f}}, {"deep_color", {0.08f, 0.42f, 0.6f}}, {"clarity", {7}}, {"depth_steps", {6}}, {"wave_height", {0.18f}}, {"wave_length", {7}}, {"ripple_strength", {0.5f}}, {"shore_foam", {0.9f}}, {"foam_scale", {1}}, {"foam_color", {1, 0.99f, 0.94f}}, {"caustic_strength", {0.9f}}, {"under_color", {0.14f, 0.56f, 0.66f}}, {"under_visibility", {24}}}},
		{"Cómic", {{"water_stylize", {1}}, {"foam_lines", {0.7f}}, {"shallow_color", {0.35f, 0.85f, 1}}, {"deep_color", {0.03f, 0.25f, 0.72f}}, {"depth_steps", {2}}, {"clarity", {3}}, {"wave_height", {0.3f}}, {"ripple_strength", {0}}, {"foam_scale", {1.2f}}, {"foam_bubbles", {0.3f}}, {"crest_foam", {0.3f}}, {"shore_foam", {1}}, {"sun_glints", {2.5f}}, {"caustic_strength", {0.8f}}, {"caustic_scale", {0.45f}}}},
		{"Chicle", {{"water_stylize", {0.8f}}, {"foam_lines", {0.4f}}, {"shallow_color", {1, 0.72f, 0.86f}}, {"deep_color", {0.85f, 0.35f, 0.72f}}, {"clarity", {4}}, {"depth_steps", {4}}, {"wave_height", {0.2f}}, {"ripple_strength", {0.4f}}, {"foam_color", {1, 0.96f, 0.99f}}, {"shore_foam", {0.7f}}, {"foam_bubbles", {1}}, {"caustic_strength", {1}}, {"under_color", {0.9f, 0.45f, 0.72f}}}},
		{"Bioluminiscente", {{"glow_base", {0.02f}}, {"glow_strength", {1.6f}}, {"glow_color", {0.05f, 0.9f, 0.85f}}, {"water_stylize", {0.4f}}, {"foam_lines", {0.5f}}, {"shallow_color", {0.05f, 0.5f, 0.6f}}, {"deep_color", {0.01f, 0.05f, 0.16f}}, {"clarity", {4}}, {"wave_height", {0.2f}}, {"foam_color", {0.35f, 1, 0.95f}}, {"shore_foam", {0.8f}}, {"crest_foam", {0.4f}}, {"foam_bubbles", {0.8f}}, {"caustic_strength", {1.6f}}, {"under_color", {0.02f, 0.25f, 0.4f}}}},
		{"Ácido", {{"foam_scale", {0.7f}}, {"glow_base", {0.2f}}, {"glow_strength", {0.8f}}, {"glow_color", {0.5f, 1, 0.1f}}, {"water_stylize", {0.8f}}, {"foam_lines", {0.3f}}, {"shallow_color", {0.65f, 0.95f, 0.15f}}, {"deep_color", {0.15f, 0.5f, 0.05f}}, {"clarity", {1}}, {"color_depth", {1.5f}}, {"wave_height", {0.06f}}, {"ripple_strength", {0.3f}}, {"foam_color", {0.9f, 1, 0.55f}}, {"foam_bubbles", {1}}, {"shore_foam", {1.1f}}, {"caustic_strength", {0}}, {"flow_speed", {0.08f}}, {"water_drag", {3}}, {"under_color", {0.35f, 0.7f, 0.08f}}, {"under_visibility", {4}}}},
		{"Lava de dibujo", {{"foam_scale", {0.6f}}, {"foam_color", {0.9f, 0.6f, 0.1f}}, {"foam_lines", {0.9f}}, {"glow_base", {0.45f}}, {"glow_strength", {2}}, {"glow_color", {1, 0.3f, 0.03f}}, {"water_stylize", {1}}, {"shallow_color", {1, 0.42f, 0.05f}}, {"deep_color", {0.5f, 0.05f, 0.02f}}, {"clarity", {0.2f}}, {"color_depth", {1}}, {"depth_steps", {2}}, {"wave_height", {0.08f}}, {"wave_speed", {0.35f}}, {"ripple_strength", {0.2f}}, {"reflection", {0.1f}}, {"foam_bubbles", {0.6f}}, {"shore_foam", {0.9f}}, {"crest_foam", {0}}, {"caustic_strength", {0}}, {"sun_glints", {0}}, {"water_drag", {6}}, {"splash_height", {0.6f}}, {"under_color", {0.9f, 0.2f, 0.02f}}, {"under_visibility", {1.5f}}}},
		{"Blanco y tinta", {{"water_stylize", {1}}, {"foam_lines", {1}}, {"shallow_color", {0.8f, 0.8f, 0.8f}}, {"deep_color", {0.12f, 0.12f, 0.13f}}, {"depth_steps", {3}}, {"clarity", {4}}, {"wave_height", {0.25f}}, {"ripple_strength", {0}}, {"foam_color", {1, 1, 1}}, {"shore_foam", {0.7f}}, {"foam_bubbles", {0.2f}}, {"caustic_strength", {0.6f}}, {"caustic_dispersion", {0}}, {"under_color", {0.4f, 0.4f, 0.42f}}}},
		{"Anime", {{"water_stylize", {0.6f}}, {"shallow_color", {0.42f, 0.86f, 0.9f}}, {"deep_color", {0.08f, 0.32f, 0.72f}}, {"depth_steps", {5}}, {"clarity", {8}}, {"wave_height", {0.3f}}, {"sun_glints", {2.4f}}, {"ripple_strength", {0.9f}}, {"shore_foam", {0.5f}}, {"caustic_strength", {1.5f}}, {"under_color", {0.12f, 0.48f, 0.82f}}, {"under_visibility", {26}}}},
		{"Low poly", {{"foam_bubbles", {0}}, {"low_poly", {1}}, {"water_stylize", {0.35f}}, {"wave_height", {0.6f}}, {"wave_length", {8}}, {"ripple_strength", {0}}, {"shallow_color", {0.3f, 0.78f, 0.82f}}, {"deep_color", {0.08f, 0.34f, 0.6f}}, {"crest_foam", {0}}, {"clarity", {4}}, {"water_roughness", {0.25f}}}},
		{"Pixel art", {{"pixel_size", {0.14f}}, {"water_stylize", {1}}, {"depth_steps", {4}}, {"shallow_color", {0.36f, 0.78f, 0.86f}}, {"deep_color", {0.14f, 0.3f, 0.62f}}, {"wave_height", {0.08f}}, {"ripple_strength", {0.5f}}, {"shore_foam", {0.6f}}, {"foam_scale", {0.8f}}, {"caustic_strength", {0.9f}}}},
		{"Mágica", {{"glow_strength", {2.2f}}, {"water_stylize", {0.5f}}, {"shallow_color", {0.35f, 0.3f, 0.8f}}, {"deep_color", {0.12f, 0.04f, 0.34f}}, {"clarity", {4}}, {"caustic_strength", {2.2f}}, {"caustic_dispersion", {1.4f}}, {"wave_height", {0.12f}}, {"under_color", {0.28f, 0.14f, 0.7f}}, {"foam_color", {0.75f, 0.9f, 1}}}},
	};
	// Cada agua suena distinta. Los que no estan aqui (Lago) usan los valores iniciales.
	struct Voice { const char* style; float olas, chapoteo, orilla, corriente, burbujas, magia, ranas, tono; };
	for (const Voice& v : std::vector<Voice>{
		{"Mar abierto", 1, 0, 0.7f, 0, 0, 0, 0, 0.88f}, {"Playa tropical", 0.35f, 0.1f, 0.9f, 0, 0, 0, 0, 1}, {"Piscina", 0, 0.5f, 0, 0, 0, 0, 0, 1.15f},
		{"Río", 0, 0.15f, 0, 0.9f, 0, 0, 0.12f, 1}, {"Pantano", 0, 0.2f, 0, 0, 0.45f, 0, 0.75f, 0.9f}, {"Aventura (dibujo)", 0.3f, 0.35f, 0.6f, 0, 0, 0, 0, 1.05f},
		{"Mar de leyenda", 0.7f, 0, 0.75f, 0, 0, 0, 0, 1}, {"Cuento pintado", 0.1f, 0.5f, 0.3f, 0, 0, 0.12f, 0.35f, 1.05f}, {"Cómic", 0.5f, 0.2f, 0.6f, 0, 0, 0, 0, 1.1f},
		{"Chicle", 0, 0.5f, 0.15f, 0, 0.3f, 0, 0, 1.35f}, {"Bioluminiscente", 0.25f, 0.2f, 0.4f, 0, 0, 0.4f, 0, 0.95f}, {"Ácido", 0, 0.1f, 0, 0, 0.85f, 0, 0, 1.15f},
		{"Lava de dibujo", 0, 0, 0, 0, 1, 0, 0, 0.55f}, {"Blanco y tinta", 0.4f, 0.2f, 0.5f, 0, 0, 0, 0, 0.9f}, {"Anime", 0.35f, 0.25f, 0.65f, 0, 0, 0, 0, 1},
		{"Low poly", 0.4f, 0.3f, 0.4f, 0, 0, 0, 0, 1.05f}, {"Pixel art", 0, 0.5f, 0.3f, 0, 0, 0, 0, 1.25f}, {"Mágica", 0, 0.3f, 0.1f, 0, 0, 0.75f, 0, 1.05f}}) {
		auto it = std::find_if(b.s.presets.begin(), b.s.presets.end(), [&](const Preset& p) { return p.name == v.style; }); if (it == b.s.presets.end()) throw std::runtime_error(std::string("Sonido de un agua que no existe: ") + v.style);
		for (auto& [k, x] : std::vector<std::pair<const char*, float>>{{"olas", v.olas}, {"chapoteo", v.chapoteo}, {"orilla", v.orilla}, {"corriente", v.corriente}, {"burbujas", v.burbujas}, {"magia", v.magia}, {"ranas", v.ranas}, {"tono", v.tono}}) it->values.push_back({std::string("sonido_") + k, {x}});
	}
	organize(b.s);
	return b.s;
}

// Mismos nombres que en clima.gd y clima_capa.gd: asi se exportan tal cual
ParamSet makeWeatherParams() {
	Builder b; b.s.id = "clima";
	b.g("");
	b.b("activo", "Con clima", false, "");
	b.g("Clima");
	b.f("intensidad", "Intensidad", 1, 0, 1, "Partículas, niebla, rayos, nieve y cambio de cielo, todo a la vez.");
	b.f("cielo_mezcla", "Cuánto cambia tu cielo", 1, 0, 1, "0 = tu cielo se queda como está y solo cae la lluvia, la nieve... 1 = toma los colores y las nubes del clima.");
	b.g("Viento");
	b.f("viento_direccion", "Dirección (°)", 90, -180, 180, "Hacia dónde sopla.");
	b.f("viento_fuerza", "Fuerza (m/s)", 2, 0, 40, "Inclina la lluvia y arrastra hojas, nieve y polvo.");
	b.f("rafagas", "Ráfagas", 0.3f, 0, 1.5f, "");
	b.f("rafagas_frecuencia", "Frecuencia de las ráfagas", 0.5f, 0, 4, "");
	b.g("Rayos");
	b.b("rayos_activos", "Rayos automáticos", false, "Caen solos de vez en cuando.");
	b.f("rayos_por_minuto", "Rayos por minuto", 8, 0.5f, 40, "");
	b.f("rayos_energia", "Fuerza del destello", 3, 0, 12, "");
	b.f("rayos_duracion", "Duración (s)", 0.35f, 0.1f, 2, "");
	b.c("rayos_color", "Color", 0.78f, 0.84f, 1, "");
	b.g("Niebla");
	b.b("niebla_activa", "Con niebla", true, "");
	b.c("niebla_color", "Color", 0.7f, 0.78f, 0.86f, "");
	b.f("niebla_densidad", "Densidad", 0.003f, 0, 0.1f, "Tapa lo que está lejos.");
	b.f("niebla_cielo", "Sobre el cielo", 0.3f, 0, 1, "Cuánto tapa el horizonte y las nubes.");
	b.f("niebla_densidad_altura", "Niebla baja", 0, 0, 2, "Capa pegada al suelo.");
	b.f("niebla_altura", "Hasta qué altura (m)", 0, -20, 50, "Altura de la niebla baja.");
	b.g("Suelo: nieve y agua");
	b.f("nieve_suelo", "Nieve acumulada", 0, 0, 1, "Cubre lo que mira hacia arriba. No cae bajo techo.");
	b.c("nieve_color", "Color de la nieve", 0.93f, 0.95f, 1, "");
	b.f("humedad", "Suelo mojado", 0, 0, 1, "");
	b.f("charcos", "Charcos", 0, 0, 1, "Necesita suelo mojado.");
	b.g("Fenómenos del cielo");
	b.f("aurora", "Aurora boreal", 0, 0, 3, "Se ve de noche.");
	b.c("aurora_color_a", "Aurora: color de abajo", 0.2f, 0.95f, 0.55f, "");
	b.c("aurora_color_b", "Aurora: color de arriba", 0.55f, 0.25f, 0.9f, "");
	b.f("arcoiris", "Arcoíris", 0, 0, 1.5f, "Sale en el lado contrario al sol, y mejor con el sol bajo.");
	b.f("tornado", "Tornado", 0, 0, 1.5f, "");
	b.f("tornado_azimut", "Dirección del tornado (°)", 0, -180, 180, "");
	b.g("Colores del cielo del clima");
	b.c("cielo_arriba", "Cielo arriba", 0.16f, 0.36f, 0.68f, "");
	b.c("cielo_horizonte", "Cielo en el horizonte", 0.66f, 0.79f, 0.9f, "");
	b.f("nubes_cobertura", "Cantidad de nubes", 0.35f, 0, 1, "");
	b.f("nubes_opacidad", "Nubes: opacidad", 0.9f, 0, 1, "");
	b.f("nubes_suavidad", "Nubes: suavidad", 0.25f, 0.02f, 1, "");
	b.f("nubes_escala", "Nubes: repetición", 1.2f, 0.2f, 6, "Más alto = nubes más pequeñas.");
	b.c("nubes_color_luz", "Nubes: parte iluminada", 1, 1, 1, "");
	b.c("nubes_color_sombra", "Nubes: sombra", 0.62f, 0.67f, 0.74f, "");
	b.f("cirros", "Cirros", 0, 0, 1, "");
	b.f("estrellas", "Estrellas", 0, 0, 2, "");
	b.b("luna", "De noche, con luna", false, "");
	b.c("sol_color", "Color de la luz", 1, 0.95f, 0.85f, "");
	b.f("sol_energia", "Fuerza de la luz", 1, 0, 6, "");
	b.f("sol_elevacion", "Altura del sol o la luna (°)", 45, -10, 90, "Solo cambia la tuya de noche, al amanecer, al atardecer y con arcoíris.");
	b.f("sol_azimut", "Dirección del sol o la luna (°)", -35, -180, 180, "");
	b.f("sol_tamano", "Tamaño del sol o la luna", 1, 0, 8, "");
	b.f("sol_halo", "Halo", 0.4f, 0, 2, "");
	b.c("ambiente_color", "Luz ambiente", 0.72f, 0.8f, 0.92f, "");
	b.f("ambiente_energia", "Fuerza de la luz ambiente", 0.5f, 0, 4, "");
	b.g("Sonido");
	for (auto& s : std::vector<std::vector<const char*>>{{"sonido_lluvia", "Lluvia"}, {"sonido_viento", "Viento"}, {"sonido_truenos", "Truenos"}, {"sonido_granizo", "Granizo"}, {"sonido_arena", "Arena"}, {"sonido_fuego", "Fuego"}, {"sonido_grillos", "Grillos"}, {"sonido_pajaros", "Pájaros"}, {"sonido_estruendo", "Estruendo"}})
		b.f(s[0], s[1], 0, 0, 1, "En la aplicación también se oye, si el sonido está activado.");
	return b.s;
}
ParamSet makeLayerParams(int n) {
	Builder b; b.s.id = "capa" + std::to_string(n);
	b.g("Capa");
	b.b("activa", "Activa", false, "");
	Param& t = b.f("forma", "Forma", 0, 0, 8, ""); t.type = Param::Choice; t.choices = {"Gota", "Disco", "Copo de nieve", "Granizo", "Hoja", "Destello", "Humo / polvo", "Pétalo", "Escombro"};
	b.i("densidad", "Cantidad", 3000, 0, 60000, "Partículas alrededor de la cámara.");
	b.f("area", "Zona alrededor de la cámara (m)", 30, 4, 150, "");
	b.f("altura", "Altura de la zona (m)", 20, 2, 80, "");
	b.f("velocidad", "Velocidad de caída (m/s)", 10, -10, 60, "En negativo, suben.");
	b.f("variacion_velocidad", "Variación de velocidad", 0.2f, 0, 0.9f, "");
	b.f("influencia_viento", "Cuánto la arrastra el viento", 1, 0, 3, "");
	b.f("vaiven", "Vaivén", 0, 0, 5, "");
	b.f("vaiven_frecuencia", "Rapidez del vaivén", 1, 0, 6, "");
	b.f("giro", "Giro", 0, 0, 12, "");
	b.f("volteo", "Volteo", 0, 0, 1, "Como una hoja que da vueltas al caer.");
	b.f("tamano", "Tamaño (m)", 0.05f, 0.002f, 12, "");
	b.f("variacion_tamano", "Variación de tamaño", 0.3f, 0, 0.95f, "");
	b.f("estiramiento", "Estiramiento", 1, 1, 100, "Alarga la partícula en la dirección en que cae.");
	b.f("suavidad", "Suavidad", 0.5f, 0.02f, 1, "");
	b.c("color_a", "Color", 1, 1, 1, "");
	b.c("color_b", "Segundo color", 1, 1, 1, "Cada partícula sale entre uno y otro.");
	b.f("opacidad", "Opacidad", 0.8f, 0, 1, "");
	b.f("brillo", "Brillo propio", 0, 0, 8, "Para brasas, luciérnagas o magia.");
	b.f("parpadeo", "Parpadeo", 0, 0, 1, "");
	b.f("parpadeo_frecuencia", "Rapidez del parpadeo", 1, 0, 10, "");
	b.b("aditivo", "Sumar luz", false, "Para cosas que brillan.");
	b.b("choca", "Choca con el suelo y los techos", true, "");
	b.i("salpicaduras", "Salpicaduras", 0, 0, 20000, "");
	b.f("salpicadura_tamano", "Tamaño de las salpicaduras", 0.1f, 0.01f, 1, "");
	b.f("salpicadura_duracion", "Duración de las salpicaduras", 0.35f, 0.05f, 2, "");
	return b.s;
}
