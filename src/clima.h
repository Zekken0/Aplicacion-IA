// Modelo de datos de un clima.
//
// Cada parámetro se declara UNA sola vez en visitarCapa / visitarSeccion. De esa
// declaración salen la interfaz, el guardado en JSON y la exportación a Godot, así que
// para añadir un parámetro basta con el campo, su línea en el visitante y su uso en los
// scripts de godot/ (con el mismo identificador).
#pragma once
#include <array>
#include <string>
#include <vector>

struct Color { float r = 1, g = 1, b = 1; };

inline constexpr std::array<const char*, 9> kFormas = {
    "Gota", "Disco", "Copo de nieve", "Granizo", "Hoja", "Destello", "Humo / polvo", "Pétalo", "Escombro"};

enum Forma { Gota, Disco, Copo, Granizo, Hoja, Destello, Humo, Petalo, Escombro };

struct Capa {
    std::string nombre = "Capa";
    bool activa = true;
    int forma = Gota;
    int densidad = 3000;
    float area = 30, altura = 20;
    float velocidad = 10, variacion_velocidad = 0.2f, influencia_viento = 1;
    float vaiven = 0, vaiven_frecuencia = 1, giro = 0, volteo = 0;
    float tamano = 0.05f, variacion_tamano = 0.3f, estiramiento = 1, suavidad = 0.5f;
    Color color_a, color_b;
    float opacidad = 0.8f, brillo = 0, parpadeo = 0, parpadeo_frecuencia = 1;
    bool aditivo = false;
    bool choca = true;
    int salpicaduras = 0;
    float salpicadura_tamano = 0.1f, salpicadura_duracion = 0.35f;
};

struct Clima {
    std::string nombre = "Mi clima";
    float intensidad = 1;
    // Cielo
    Color cielo_arriba{0.16f, 0.36f, 0.68f}, cielo_horizonte{0.66f, 0.79f, 0.90f}, cielo_suelo{0.25f, 0.24f, 0.22f};
    float estrellas = 0;
    float nubes_cobertura = 0.35f, nubes_opacidad = 0.9f, nubes_suavidad = 0.25f, nubes_escala = 1.2f;
    float nubes_detalle = 0.5f, nubes_velocidad = 1;
    Color nubes_color_luz{1, 1, 1}, nubes_color_sombra{0.62f, 0.67f, 0.74f};
    float cirros = 0, arcoiris = 0, aurora = 0;
    Color aurora_color_a{0.2f, 0.95f, 0.55f}, aurora_color_b{0.55f, 0.25f, 0.9f};
    float tornado = 0, tornado_azimut = 180;
    // Luz
    bool luna = false;
    Color sol_color{1, 0.95f, 0.85f};
    float sol_energia = 1, sol_elevacion = 45, sol_azimut = 215, sol_tamano = 1, sol_halo = 0.4f;
    bool sol_sombras = true;
    Color ambiente_color{0.72f, 0.80f, 0.92f};
    float ambiente_energia = 0.5f;
    // Niebla
    bool niebla_activa = true;
    Color niebla_color{0.70f, 0.78f, 0.86f};
    float niebla_densidad = 0.003f, niebla_altura = 0, niebla_densidad_altura = 0, niebla_cielo = 0.3f;
    // Viento
    float viento_direccion = 90, viento_fuerza = 2, rafagas = 0.3f, rafagas_frecuencia = 0.5f;
    // Rayos
    bool rayos_activos = false;
    float rayos_por_minuto = 8, rayos_energia = 3, rayos_duracion = 0.35f;
    Color rayos_color{0.78f, 0.84f, 1};
    bool rayos_visibles = true;
    // Suelo
    float nieve_suelo = 0, humedad = 0, charcos = 0;
    Color nieve_color{0.93f, 0.95f, 1};
    // Sonido
    float sonido_volumen = 1;
    float sonido_lluvia = 0, sonido_viento = 0, sonido_truenos = 0, sonido_granizo = 0, sonido_arena = 0, sonido_fuego = 0, sonido_grillos = 0, sonido_pajaros = 0, sonido_estruendo = 0;
    // Imagen
    float exposicion = 1, brillo_imagen = 1, contraste = 1, saturacion = 1;

    std::vector<Capa> capas;
};

enum class Seccion { Cielo, Luz, Niebla, Viento, Rayos, Suelo, Sonido, Imagen };
inline constexpr std::array<const char*, 8> kSecciones = {"Cielo", "Luz", "Niebla", "Viento", "Rayos", "Suelo", "Sonido", "Imagen"};

// Un visitante implementa: grupo, real, entero, logico, color, opcion.
// `log` pide un control logarítmico (rangos muy amplios).
template <class C, class V>
void visitarCapa(C& c, V& v) {
    v.grupo("General");
    v.logico("activa", "Activa", c.activa, "Muestra u oculta esta capa");
    v.opcion("forma", "Forma", c.forma, kFormas, "Dibujo de cada partícula");
    v.entero("densidad", "Densidad", c.densidad, 0, 60000, "Número de partículas alrededor de la cámara", true);
    v.real("area", "Área (m)", c.area, 4, 150, "Ancho de la zona que rodea a la cámara. Más área con la misma densidad = más dispersas");
    v.real("altura", "Altura (m)", c.altura, 2, 80, "Alto de la zona que rodea a la cámara");
    v.grupo("Movimiento");
    v.real("velocidad", "Caída (m/s)", c.velocidad, -10, 60, "Velocidad de caída. En negativo, las partículas suben");
    v.real("variacion_velocidad", "Variación", c.variacion_velocidad, 0, 0.9f, "Diferencia de velocidad entre partículas");
    v.real("influencia_viento", "Efecto del viento", c.influencia_viento, 0, 3, "Cuánto arrastra el viento a esta capa");
    v.real("vaiven", "Vaivén (m)", c.vaiven, 0, 5, "Amplitud del balanceo lateral");
    v.real("vaiven_frecuencia", "Ritmo del vaivén", c.vaiven_frecuencia, 0, 6, "Rapidez del balanceo");
    v.real("giro", "Giro", c.giro, 0, 12, "Velocidad de rotación. No afecta a partículas estiradas");
    v.real("volteo", "Volteo 3D", c.volteo, 0, 1, "Hace que se den la vuelta, como una hoja al caer (necesita Giro)");
    v.grupo("Aspecto");
    v.real("tamano", "Tamaño (m)", c.tamano, 0.002f, 12, "Ancho de cada partícula", true);
    v.real("variacion_tamano", "Variación tamaño", c.variacion_tamano, 0, 0.95f, "Diferencia de tamaño entre partículas");
    v.real("estiramiento", "Estiramiento", c.estiramiento, 1, 100, "Alarga la partícula en la dirección del movimiento", true);
    v.real("suavidad", "Suavidad", c.suavidad, 0.02f, 1, "Difuminado del borde");
    v.color("color_a", "Color A", c.color_a, "Cada partícula toma un color entre A y B");
    v.color("color_b", "Color B", c.color_b, "Cada partícula toma un color entre A y B");
    v.real("opacidad", "Opacidad", c.opacidad, 0, 1, "Transparencia general");
    v.real("brillo", "Luz propia", c.brillo, 0, 8, "Con 0 solo recibe la luz del clima; más alto, brilla en la oscuridad");
    v.real("parpadeo", "Parpadeo", c.parpadeo, 0, 1, "Hace que se enciendan y apaguen");
    v.real("parpadeo_frecuencia", "Ritmo parpadeo", c.parpadeo_frecuencia, 0, 10, "Rapidez del parpadeo");
    v.logico("aditivo", "Mezcla aditiva", c.aditivo, "Suma luz al fondo: ideal para brasas, chispas y magia");
    v.grupo("Choque");
    v.logico("choca", "Choca", c.choca, "No cae bajo techo ni atraviesa el suelo");
    v.entero("salpicaduras", "Salpicaduras", c.salpicaduras, 0, 20000, "Cuántas hay a la vez al golpear el suelo y los techos (necesita Choca)", true);
    v.real("salpicadura_tamano", "Tamaño salpic. (m)", c.salpicadura_tamano, 0.01f, 1, "Alto que alcanzan las gotas al rebotar");
    v.real("salpicadura_duracion", "Duración salpic. (s)", c.salpicadura_duracion, 0.05f, 2, "Lo que tarda cada una en desaparecer");
}

template <class C, class V>
void visitarSeccion(C& c, Seccion s, V& v) {
    switch (s) {
    case Seccion::Cielo:
        v.grupo("Colores del cielo");
        v.color("cielo_arriba", "Cenit", c.cielo_arriba, "Color en lo más alto del cielo");
        v.color("cielo_horizonte", "Horizonte", c.cielo_horizonte, "Color junto al horizonte");
        v.color("cielo_suelo", "Bajo el horizonte", c.cielo_suelo, "Color por debajo del horizonte");
        v.real("estrellas", "Estrellas", c.estrellas, 0, 2, "Brillo de las estrellas");
        v.grupo("Nubes");
        v.real("nubes_cobertura", "Cobertura", c.nubes_cobertura, 0, 1, "Cuánto cielo tapan");
        v.real("nubes_opacidad", "Densidad", c.nubes_opacidad, 0, 1, "Lo opacas que son");
        v.real("nubes_suavidad", "Suavidad", c.nubes_suavidad, 0.02f, 1, "Bordes definidos o difusos");
        v.real("nubes_escala", "Escala", c.nubes_escala, 0.2f, 6, "Más alto = nubes más pequeñas", true);
        v.real("nubes_detalle", "Detalle", c.nubes_detalle, 0.2f, 0.75f, "Rugosidad de las nubes");
        v.real("nubes_velocidad", "Velocidad", c.nubes_velocidad, 0, 10, "Multiplica el arrastre del viento sobre las nubes");
        v.color("nubes_color_luz", "Zona iluminada", c.nubes_color_luz, "Color de la parte iluminada");
        v.color("nubes_color_sombra", "Zona en sombra", c.nubes_color_sombra, "Color de la parte oscura");
        v.real("cirros", "Cirros", c.cirros, 0, 1, "Hebras finas de hielo, por encima de las demás nubes");
        v.grupo("Fenómenos");
        v.real("arcoiris", "Arcoíris", c.arcoiris, 0, 1.5f, "Sale en el lado opuesto al sol; necesita el sol bajo (menos de 40 grados)");
        v.real("aurora", "Aurora", c.aurora, 0, 3, "Brillo de la aurora boreal");
        v.color("aurora_color_a", "Aurora, base", c.aurora_color_a, "Color de la parte baja de las cortinas");
        v.color("aurora_color_b", "Aurora, punta", c.aurora_color_b, "Color de la parte alta de las cortinas");
        v.real("tornado", "Tornado", c.tornado, 0, 1.5f, "Grosor del embudo en el horizonte. Con 0 no hay tornado");
        v.real("tornado_azimut", "Dirección tornado", c.tornado_azimut, 0, 360, "En qué punto del horizonte está, en grados");
        break;
    case Seccion::Luz:
        v.grupo("Sol / luna");
        v.logico("luna", "Es la luna", c.luna, "Dibuja la luna en vez del sol");
        v.color("sol_color", "Color", c.sol_color, "Color de la luz principal");
        v.real("sol_energia", "Energía", c.sol_energia, 0, 6, "Fuerza de la luz principal");
        v.real("sol_elevacion", "Elevación", c.sol_elevacion, -10, 90, "Altura sobre el horizonte, en grados");
        v.real("sol_azimut", "Dirección", c.sol_azimut, 0, 360, "Giro alrededor del horizonte, en grados");
        v.real("sol_tamano", "Tamaño del disco", c.sol_tamano, 0, 8, "Tamaño del sol o la luna en el cielo");
        v.real("sol_halo", "Halo", c.sol_halo, 0, 2, "Resplandor alrededor del disco");
        v.logico("sol_sombras", "Sombras en Godot", c.sol_sombras, "La vista previa no dibuja sombras; en Godot sí se verán");
        v.grupo("Luz ambiente");
        v.color("ambiente_color", "Color ambiente", c.ambiente_color, "Luz que llega a las zonas en sombra");
        v.real("ambiente_energia", "Energía ambiente", c.ambiente_energia, 0, 4, "Fuerza de la luz ambiente");
        break;
    case Seccion::Niebla:
        v.grupo("Niebla");
        v.logico("niebla_activa", "Activa", c.niebla_activa, "Activa la niebla");
        v.color("niebla_color", "Color", c.niebla_color, "Color de la niebla");
        v.real("niebla_densidad", "Densidad", c.niebla_densidad, 0, 0.3f, "Cuánto oculta a lo lejos", true);
        v.real("niebla_cielo", "Efecto en el cielo", c.niebla_cielo, 0, 1, "Cuánto cubre la niebla el cielo");
        v.grupo("Niebla baja");
        v.real("niebla_altura", "Altura (m)", c.niebla_altura, -20, 50, "Por debajo de esta altura se acumula niebla");
        v.real("niebla_densidad_altura", "Densidad baja", c.niebla_densidad_altura, 0, 2, "Con 0 no hay niebla baja");
        break;
    case Seccion::Viento:
        v.grupo("Viento");
        v.real("viento_direccion", "Dirección", c.viento_direccion, 0, 360, "Hacia dónde sopla, en grados");
        v.real("viento_fuerza", "Fuerza (m/s)", c.viento_fuerza, 0, 40, "Velocidad media");
        v.real("rafagas", "Ráfagas", c.rafagas, 0, 1.5f, "Cuánto cambia la fuerza");
        v.real("rafagas_frecuencia", "Ritmo de ráfagas", c.rafagas_frecuencia, 0, 4, "Cada cuánto cambia");
        break;
    case Seccion::Rayos:
        v.grupo("Rayos");
        v.logico("rayos_activos", "Activos", c.rayos_activos, "Activa los relámpagos");
        v.real("rayos_por_minuto", "Rayos por minuto", c.rayos_por_minuto, 0.5f, 40, "Frecuencia media");
        v.real("rayos_energia", "Energía", c.rayos_energia, 0, 12, "Fuerza del destello");
        v.real("rayos_duracion", "Duración (s)", c.rayos_duracion, 0.1f, 2, "Cuánto tarda en apagarse");
        v.color("rayos_color", "Color", c.rayos_color, "Color del destello");
        v.logico("rayos_visibles", "Dibujar el rayo", c.rayos_visibles, "Sin marcar, solo se ve el resplandor");
        break;
    case Seccion::Suelo:
        v.grupo("Nieve acumulada");
        v.real("nieve_suelo", "Cantidad", c.nieve_suelo, 0, 1, "Cubre suelo, tejados y árboles, pero no lo que está bajo techo");
        v.color("nieve_color", "Color", c.nieve_color, "También sirve para ceniza o arena");
        v.grupo("Agua");
        v.real("humedad", "Mojado", c.humedad, 0, 1, "Oscurece las superficies y refleja el cielo");
        v.real("charcos", "Charcos", c.charcos, 0, 1, "Zonas encharcadas (necesita Mojado)");
        break;
    case Seccion::Sonido:
        v.grupo("Sonido");
        v.real("sonido_volumen", "Volumen", c.sonido_volumen, 0, 1, "Volumen general");
        v.real("sonido_lluvia", "Lluvia", c.sonido_lluvia, 0, 1, "De llovizna a aguacero");
        v.real("sonido_viento", "Viento", c.sonido_viento, 0, 1, "Sigue las ráfagas del clima");
        v.real("sonido_truenos", "Truenos", c.sonido_truenos, 0, 1, "Suenan después de cada rayo, según lo lejos que caiga");
        v.real("sonido_granizo", "Granizo", c.sonido_granizo, 0, 1, "Golpes de hielo contra el suelo");
        v.real("sonido_arena", "Arena y nieve", c.sonido_arena, 0, 1, "Roce de arena o nieve arrastrada por el viento");
        v.real("sonido_fuego", "Fuego", c.sonido_fuego, 0, 1, "Crepitar de brasas");
        v.real("sonido_grillos", "Grillos", c.sonido_grillos, 0, 1, "Ambiente nocturno");
        v.real("sonido_pajaros", "Pájaros", c.sonido_pajaros, 0, 1, "Ambiente diurno");
        v.real("sonido_estruendo", "Estruendo", c.sonido_estruendo, 0, 1, "Rugido grave de tornados y huracanes");
        break;
    case Seccion::Imagen:
        v.grupo("Ajuste de imagen");
        v.real("exposicion", "Exposición", c.exposicion, 0.1f, 4, "Luz total de la imagen");
        v.real("brillo_imagen", "Brillo", c.brillo_imagen, 0.2f, 2, "Brillo final");
        v.real("contraste", "Contraste", c.contraste, 0.5f, 2, "Contraste final");
        v.real("saturacion", "Saturación", c.saturacion, 0, 2, "Con 0, blanco y negro");
        break;
    }
}

template <class C, class V>
void visitarClima(C& c, V& v) {
    v.real("intensidad", "Intensidad", c.intensidad, 0, 1, "Intensidad global: partículas, niebla, rayos, nieve y agua del suelo");
    for (size_t i = 0; i < kSecciones.size(); ++i) visitarSeccion(c, static_cast<Seccion>(i), v);
}

// --- Climas de partida ---
struct Preset { const char* id; const char* categoria; Clima clima; };  // agrupados por categoría
const std::vector<Preset>& presets();
const Preset* buscarPreset(const std::string& id);
// Capa nueva con valores razonables para cada forma.
Capa capaDe(int forma);
// Elige los sonidos que corresponden a las capas, el viento y los rayos del clima.
void sonidoAutomatico(Clima& c);

// --- Archivos (.clima, JSON). Las rutas van en UTF-8. ---
std::string aJson(const Clima& c);
// Lanza std::runtime_error si el texto no es un clima. Los campos que falten usan su
// valor por defecto y los que se salgan de rango se recortan.
Clima desdeJson(const std::string& texto);
void guardar(const Clima& c, const std::string& ruta);
Clima cargar(const std::string& ruta);
