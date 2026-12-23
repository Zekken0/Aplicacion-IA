#include "params.h"
#include <cstdlib>
#include <stdexcept>

Param& ParamSet::at(const std::string& key) {
	for (auto& p : items) if (p.key == key) return p;
	throw std::out_of_range("Parametro desconocido: " + key);
}
const Param& ParamSet::at(const std::string& key) const { return const_cast<ParamSet*>(this)->at(key); }
void ParamSet::reset() { for (auto& p : items) for (int i = 0; i < 3; i++) p.v[i] = p.def[i]; }
void ParamSet::apply(const Preset& pr) {
	reset();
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
	b.f("sun_size", "Tamaño del disco", 1.2f, 0.2f, 12, "El sol real mide 0,53°. Los estilos de dibujo quedan mejor con 4 o más.");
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
	b.c("sunset_color", "Color del atardecer", 1, 0.5f, 0.25f, "Aparece cuando el sol está bajo.");
	b.g("Nubes");
	b.f("cloud_cover", "Cantidad", 0.5f, 0, 1, "0 = despejado, 1 = cubierto.");
	b.f("cloud_density", "Densidad", 1, 0.05f, 4, "Lo opacas que son.");
	b.f("cloud_scale", "Tamaño", 1.8f, 0.4f, 8, "Tamaño de cada nube.");
	b.f("cloud_height", "Altura (km)", 1.6f, 0.4f, 6, "Altura de la base.");
	b.f("cloud_thickness", "Grosor (km)", 1.5f, 0.2f, 5, "Cuánto crecen hacia arriba.");
	b.f("cloud_softness", "Suavidad", 0.25f, 0, 1, "0 = bordes definidos, 1 = difusas como niebla.");
	b.f("cloud_detail", "Detalle", 0.7f, 0, 1.5f, "Rizos pequeños en los bordes.");
	b.f("cloud_bands", "Bandas de dibujo", 0, 0, 6, "0 = luz suave. Con 2-4 la sombra va a escalones, como en el anime.");
	b.f("cloud_silver", "Borde brillante", 1, 0, 4, "Brillo del contorno cuando el sol queda detrás.");
	b.c("cloud_color", "Color", 1, 1, 1, "Color de la nube iluminada.");
	b.c("cloud_shadow_color", "Color de la sombra", 0.55f, 0.65f, 0.8f, "Color de la parte de abajo.");
	b.f("cirrus_amount", "Nubes altas (cirros)", 0.25f, 0, 1, "Velos finos a gran altura.");
	b.f("cloud_speed", "Viento", 1, 0, 20, "Velocidad de las nubes.");
	b.f("cloud_direction", "Dirección del viento (°)", 60, -180, 180, "Hacia dónde se mueven.");
	b.i("cloud_steps", "Calidad", 28, 8, 96, "Pasos por píxel. Más = mejor y más lento. 16-32 va bien para juegos.").shader = false;
	b.g("Noche");
	b.c("night_color", "Color de la noche", 0.1f, 0.16f, 0.34f, "Tono del cielo sin sol.");
	b.f("star_brightness", "Brillo de estrellas", 1, 0, 6, "");
	b.f("star_density", "Cantidad de estrellas", 0.5f, 0, 1, "");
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

	b.s.presets = {
		{"Día despejado", {{"cloud_cover", {0.28f}}, {"sun_elevation", {48}}}},
		{"Nubes de verano", {}},
		{"Atardecer", {{"sun_elevation", {4}}, {"sun_azimuth", {12}}, {"mie", {1.8f}}, {"cloud_cover", {0.42f}}, {"cirrus_amount", {0.6f}}, {"exposure", {1.7f}}, {"haze_color", {0.95f, 0.62f, 0.42f}}, {"haze_amount", {0.12f}}, {"light_energy", {3.4f}}, {"cloud_shadow_color", {0.5f, 0.45f, 0.6f}}}},
		{"Tormenta", {{"cloud_cover", {0.85f}}, {"cloud_density", {2}}, {"cloud_thickness", {2.6f}}, {"cloud_height", {1}}, {"cloud_scale", {3.4f}}, {"sky_saturation", {0.35f}}, {"sun_intensity", {10}}, {"light_energy", {0.7f}}, {"cloud_color", {0.8f, 0.83f, 0.88f}}, {"cloud_shadow_color", {0.52f, 0.56f, 0.62f}}, {"haze_amount", {0.55f}}, {"haze_color", {0.5f, 0.54f, 0.6f}}, {"fog_density", {0.006f}}, {"cloud_speed", {5}}}},
		{"Noche estrellada", {{"sun_elevation", {-18}}, {"cloud_cover", {0.18f}}, {"cirrus_amount", {0.05f}}, {"exposure", {2.6f}}, {"star_density", {0.75f}}, {"star_brightness", {2}}, {"milky_way", {2.4f}}, {"light_energy", {1.4f}}}},
		{"Anime", {{"sky_stylize", {1}}, {"sun_size", {4}}, {"cloud_cover", {0.5f}}, {"cloud_bands", {3}}, {"cloud_softness", {0.05f}}, {"cloud_detail", {0.45f}}, {"cloud_scale", {2.8f}}, {"cloud_thickness", {2.4f}}, {"cloud_shadow_color", {0.62f, 0.74f, 0.95f}}, {"cirrus_amount", {0.35f}}, {"haze_amount", {0.1f}}, {"zenith_color", {0.12f, 0.4f, 0.9f}}}},
		{"Planeta alienígena", {{"sky_stylize", {0.85f}}, {"zenith_color", {0.25f, 0.1f, 0.42f}}, {"horizon_color", {0.95f, 0.55f, 0.6f}}, {"sunset_color", {0.3f, 0.95f, 0.8f}}, {"sun_elevation", {14}}, {"sun_size", {7}}, {"sun_color", {1, 0.75f, 0.7f}}, {"moon_size", {16}}, {"moon_elevation", {28}}, {"moon_azimuth", {-28}}, {"cloud_color", {1, 0.82f, 0.9f}}, {"cloud_shadow_color", {0.5f, 0.35f, 0.65f}}, {"cloud_cover", {0.35f}}, {"haze_color", {0.9f, 0.55f, 0.6f}}}},
	};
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
	b.f("outline_width", "Contorno", 0, 0, 0.08f, "Línea dibujada alrededor del objeto.").shader = false;
	b.c("outline_color", "Color del contorno", 0.08f, 0.06f, 0.1f, "").shader = false;
	b.g("Color y dibujo");
	b.c("base_color", "Color principal", 0.72f, 0.36f, 0.24f, "El color del objeto (albedo): lo que se ve con luz blanca.");
	b.c("second_color", "Color secundario", 0.3f, 0.16f, 0.12f, "Se mezcla según el patrón.");
	b.f("pattern_type", "Patrón", 1, 0, 5, "Dibujo generado por fórmula; no necesita texturas ni UV.").type = Param::Choice;
	b.s.items.back().choices = {"Liso", "Manchas", "Franjas", "Vetas (mármol, grietas)", "Cuadros", "Ladrillo"};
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
	b.g("Relieve");
	b.f("bump_strength", "Fuerza", 0.5f, 0, 4, "Simula bultos cambiando la normal (hacia dónde 'mira' cada punto).");
	b.f("bump_scale", "Escala", 7, 0.5f, 40, "Más alto = grano más fino.");
	b.f("pattern_relief", "Relieve del patrón", 0, -2, 2, "Hunde (negativo) o levanta el patrón: por ejemplo, las juntas del ladrillo.");
	b.g("Efectos de luz");
	b.f("rim_strength", "Luz de borde", 0, 0, 4, "Ilumina el contorno (fresnel). Separa al personaje del fondo.");
	b.f("rim_power", "Finura del borde", 3, 0.5f, 10, "Más alto = línea más fina.");
	b.c("rim_color", "Color del borde", 0.8f, 0.9f, 1, "");
	b.f("emission_strength", "Luz propia", 0, 0, 12, "El material brilla solo: lava, neones, magia.");
	b.c("emission_color", "Color de la luz propia", 1, 0.4f, 0.08f, "");
	b.f("emission_pattern", "Solo en el patrón", 1, 0, 1, "1 = brilla solo donde está el color secundario.");
	b.f("emission_pulse", "Latido", 0, 0, 1, "Hace que la luz suba y baje.");
	b.f("through_strength", "Luz a través", 0, 0, 3, "Luz que atraviesa: hojas, cera, piel, cristal fino.");
	b.c("through_color", "Color a través", 0.9f, 0.5f, 0.3f, "");
	b.g("Movimiento");
	b.f("wind_strength", "Viento", 0, 0, 1, "Dobla la parte alta del objeto. Para hierba, hojas y telas.");
	b.f("wind_speed", "Velocidad", 1.8f, 0, 8, "");

	b.s.presets = {
		{"Roca realista", {{"base_color", {0.5f, 0.47f, 0.43f}}, {"second_color", {0.24f, 0.23f, 0.22f}}, {"surface_roughness", {0.88f}}, {"bump_strength", {1.8f}}, {"bump_scale", {4}}, {"pattern_scale", {1.6f}}, {"color_variation", {0.4f}}}},
		{"Oro", {{"base_color", {1, 0.77f, 0.34f}}, {"pattern_type", {0}}, {"metalness", {1}}, {"surface_roughness", {0.22f}}, {"roughness_variation", {0.25f}}, {"bump_strength", {0.08f}}, {"color_variation", {0}}}},
		{"Metal oxidado", {{"base_color", {0.55f, 0.55f, 0.57f}}, {"second_color", {0.45f, 0.2f, 0.08f}}, {"pattern_contrast", {3.5f}}, {"metalness", {0.6f}}, {"surface_roughness", {0.6f}}, {"roughness_variation", {0.6f}}, {"bump_strength", {0.9f}}, {"pattern_relief", {0.6f}}}},
		{"Mármol", {{"base_color", {0.92f, 0.91f, 0.89f}}, {"second_color", {0.42f, 0.42f, 0.46f}}, {"pattern_type", {3}}, {"pattern_scale", {1.3f}}, {"pattern_contrast", {0.9f}}, {"pattern_warp", {1.2f}}, {"surface_roughness", {0.18f}}, {"bump_strength", {0}}, {"color_variation", {0.05f}}}},
		{"Ladrillo", {{"base_color", {0.62f, 0.27f, 0.18f}}, {"second_color", {0.68f, 0.65f, 0.6f}}, {"pattern_type", {5}}, {"pattern_scale", {3}}, {"pattern_contrast", {1.5f}}, {"pattern_relief", {-0.6f}}, {"surface_roughness", {0.9f}}, {"bump_strength", {0.9f}}, {"bump_scale", {10}}, {"color_variation", {0.5f}}}},
		{"Dibujo animado", {{"stylize", {1}}, {"base_color", {0.95f, 0.45f, 0.3f}}, {"pattern_type", {0}}, {"bump_strength", {0}}, {"color_variation", {0}}, {"outline_width", {0.022f}}, {"rim_strength", {0.35f}}, {"rim_color", {1, 0.85f, 0.7f}}, {"band_softness", {0.04f}}}},
		{"Pintado a mano", {{"stylize", {0.75f}}, {"base_color", {0.38f, 0.62f, 0.4f}}, {"second_color", {0.2f, 0.42f, 0.4f}}, {"pattern_scale", {1.8f}}, {"pattern_contrast", {2.5f}}, {"band_count", {3}}, {"band_softness", {0.5f}}, {"bump_strength", {0.7f}}, {"bump_scale", {3}}, {"rim_strength", {0.5f}}, {"color_variation", {0.35f}}}},
		{"Lava", {{"base_color", {0.1f, 0.08f, 0.08f}}, {"second_color", {0.7f, 0.2f, 0.05f}}, {"pattern_type", {3}}, {"pattern_scale", {1.8f}}, {"pattern_contrast", {1.6f}}, {"pattern_warp", {1}}, {"emission_strength", {6}}, {"emission_pulse", {0.35f}}, {"pattern_relief", {-0.8f}}, {"bump_strength", {1.4f}}, {"surface_roughness", {0.95f}}}},
		{"Hoja / planta", {{"base_color", {0.3f, 0.5f, 0.14f}}, {"second_color", {0.16f, 0.34f, 0.1f}}, {"through_strength", {1.6f}}, {"through_color", {0.65f, 0.85f, 0.2f}}, {"light_wrap", {0.4f}}, {"wind_strength", {0.35f}}, {"surface_roughness", {0.55f}}}},
		{"Holograma", {{"stylize", {0.3f}}, {"base_color", {0.02f, 0.06f, 0.1f}}, {"second_color", {0.05f, 0.4f, 0.6f}}, {"pattern_type", {2}}, {"pattern_scale", {9}}, {"pattern_warp", {0}}, {"pattern_contrast", {3}}, {"rim_strength", {2.5f}}, {"rim_color", {0.2f, 0.85f, 1}}, {"emission_strength", {1.2f}}, {"emission_color", {0.1f, 0.7f, 1}}, {"emission_pulse", {0.4f}}, {"bump_strength", {0}}}},
	};
	return b.s;
}

ParamSet makeWaterParams() {
	Builder b; b.s.id = "agua";
	b.g("Color");
	b.c("shallow_color", "Poco profunda", 0.27f, 0.6f, 0.58f, "Color del agua en la orilla.");
	b.c("deep_color", "Profunda", 0.03f, 0.2f, 0.27f, "Color en el centro del lago.");
	b.f("clarity", "Transparencia (m)", 1.6f, 0.1f, 12, "Hasta cuántos metros se ve el fondo.");
	b.f("reflection", "Reflejo del cielo", 1, 0, 1.5f, "Cuánto refleja al mirarla de lado.");
	b.f("refraction", "Refracción", 0.35f, 0, 1.5f, "Cuánto deforma lo que hay debajo (se ve en Godot).");
	b.f("water_roughness", "Rugosidad", 0.12f, 0.01f, 1, "0 = espejo.");
	b.f("sun_glints", "Destellos del sol", 1, 0, 4, "");
	b.g("Estilo");
	b.f("water_stylize", "Realista → dibujo", 0, 0, 1, "1 = espuma de bordes nítidos y profundidad por escalones.");
	b.f("depth_steps", "Escalones de profundidad", 3, 1, 8, "Solo en modo dibujo.").type = Param::Int;
	b.g("Corriente y ondas");
	b.f("flow_speed", "Velocidad de la corriente", 1, 0, 4, "Multiplica la velocidad que calculó la simulación.");
	b.f("ripple_strength", "Fuerza de las ondas", 1, 0, 4, "Rizado pequeño de la superficie.");
	b.f("ripple_scale", "Escala de las ondas", 1.4f, 0.2f, 6, "Más alto = ondas más pequeñas.");
	b.f("wave_height", "Oleaje (m)", 0.05f, 0, 0.8f, "Altura de las olas donde hay profundidad (lagos).");
	b.f("wave_length", "Distancia entre olas (m)", 7, 1, 40, "");
	b.f("wave_speed", "Velocidad de las olas", 1.4f, 0, 6, "");
	b.g("Espuma");
	b.c("foam_color", "Color", 0.93f, 0.97f, 1, "");
	b.f("foam_amount", "Cantidad", 1, 0, 3, "Espuma donde el agua choca o se acelera.");
	b.f("foam_scale", "Escala", 1.6f, 0.2f, 6, "");
	b.f("shore_foam", "Espuma en la orilla (m)", 0.18f, 0, 1.5f, "Profundidad hasta la que llega la espuma de la orilla.");
	b.g("Cascada");
	b.f("fall_slope", "Inclinación mínima", 0.2f, 0.02f, 0.8f, "A partir de qué pendiente el agua se dibuja como cascada.");
	b.f("fall_speed", "Velocidad de caída", 3, 0, 10, "");
	b.f("fall_foam", "Blancura", 0.62f, 0, 1, "Cuánta espuma lleva la cascada.");
	b.f("mist_amount", "Bruma de agua", 1, 0, 3, "Partículas al pie de la cascada.").shader = false;
	b.g("Física en el juego");
	b.f("buoyancy", "Flotación", 1.6f, 0, 5, "1 = el objeto queda justo sumergido; más = flota más alto.").shader = false;
	b.f("current_force", "Arrastre de la corriente", 2, 0, 10, "Con qué fuerza la corriente se lleva los objetos.").shader = false;

	b.s.presets = {
		{"Río de montaña", {}},
		{"Lago cristalino", {{"clarity", {5}}, {"shallow_color", {0.42f, 0.8f, 0.76f}}, {"deep_color", {0.02f, 0.3f, 0.42f}}, {"ripple_strength", {0.5f}}, {"water_roughness", {0.05f}}, {"wave_height", {0.03f}}}},
		{"Tropical", {{"clarity", {3.5f}}, {"shallow_color", {0.35f, 0.92f, 0.85f}}, {"deep_color", {0, 0.36f, 0.62f}}, {"foam_amount", {1.3f}}}},
		{"Dibujo / Zelda", {{"water_stylize", {1}}, {"shallow_color", {0.35f, 0.85f, 0.95f}}, {"deep_color", {0.08f, 0.42f, 0.78f}}, {"clarity", {1}}, {"foam_amount", {0.8f}}, {"shore_foam", {0.1f}}, {"foam_scale", {1}}, {"reflection", {0.45f}}, {"fall_foam", {0.55f}}, {"foam_color", {1, 1, 1}}}},
		{"Pantano", {{"clarity", {0.35f}}, {"shallow_color", {0.3f, 0.32f, 0.14f}}, {"deep_color", {0.1f, 0.12f, 0.05f}}, {"ripple_strength", {0.3f}}, {"foam_amount", {0.4f}}, {"flow_speed", {0.5f}}, {"reflection", {0.7f}}, {"foam_color", {0.75f, 0.76f, 0.6f}}}},
		{"Río embravecido", {{"foam_amount", {2.2f}}, {"ripple_strength", {2.2f}}, {"flow_speed", {1.6f}}, {"fall_foam", {0.85f}}, {"fall_speed", {5}}, {"clarity", {0.9f}}, {"mist_amount", {2}}}},
	};
	return b.s;
}
