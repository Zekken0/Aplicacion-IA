#define GLAD_GL_IMPLEMENTATION
#include <glad/gl.h>

#include "vista.h"

#include <algorithm>
#include <cmath>
#include <stdexcept>
#include "recursos.h"

namespace {

constexpr float kPi = 3.14159265359f;

using Mat4 = std::array<float, 16>;  // por columnas

Vec3 operator+(Vec3 a, Vec3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
Vec3 operator*(Vec3 a, float k) { return {a.x * k, a.y * k, a.z * k}; }
float punto(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

struct Ejes { Vec3 derecha, arriba, frente; };
Ejes ejes(const Camara& c) {
    const float cg = std::cos(c.giro), sg = std::sin(c.giro), ci = std::cos(c.inclinacion), si = std::sin(c.inclinacion);
    return {{cg, 0, -sg}, {sg * si, ci, cg * si}, {-sg * ci, si, -cg * ci}};
}

Mat4 vistaProyeccion(const Camara& c, float aspecto) {
    const Ejes e = ejes(c);
    const float f = 1 / std::tan(c.campo * kPi / 360), n = 0.05f, l = 1000;
    const float a = (l + n) / (n - l), b = 2 * l * n / (n - l);
    const float dx = -punto(e.derecha, c.ojo), dy = -punto(e.arriba, c.ojo), dz = punto(e.frente, c.ojo);
    const float fx = f / aspecto;
    return {fx * e.derecha.x, f * e.arriba.x, -a * e.frente.x, e.frente.x,
            fx * e.derecha.y, f * e.arriba.y, -a * e.frente.y, e.frente.y,
            fx * e.derecha.z, f * e.arriba.z, -a * e.frente.z, e.frente.z,
            fx * dx, f * dy, a * dz + b, -dz};
}

// Shaders comunes a la vista previa y a Godot.
std::string compartido(const char* nombre) { return "#version 330 core\n" + recurso(nombre); }

const char* kPantallaVs = R"(#version 330 core
out vec2 uv;
void main() {
    uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(uv * 2.0 - 1.0, 1.0, 1.0);
})";

const char* kCieloFs = R"(
in vec2 uv;
out vec4 salida;
uniform vec3 derecha, arriba, frente;
uniform vec2 tangente;
void main() {
    vec2 p = (uv * 2.0 - 1.0) * tangente;
    salida = vec4(color_cielo(normalize(frente + derecha * p.x + arriba * p.y)), 1.0);
})";

const char* kEscenaVs = R"(#version 330 core
layout(location = 0) in vec3 posicion;
layout(location = 1) in vec3 normal;
layout(location = 2) in vec3 albedo;
uniform mat4 vp;
out vec3 mundo, n, a;
void main() { mundo = posicion; n = normal; a = albedo; gl_Position = vp * vec4(posicion, 1.0); })";

// Misma iluminación difusa y mismas fórmulas de niebla que Godot.
const char* kEscenaFs = R"(
in vec3 mundo, n, a;
out vec4 salida;
uniform vec3 camara;
void main() {
    vec3 q = normalize(n);
    vec3 c = a * (luz_ambiente + luz_sol * max(dot(q, sol), 0.0) + luz_rayo * max(dot(q, rayo), 0.0));
    c = mix(c, niebla, cantidad_niebla(mundo, camara));
    vec4 s = superficie_color(mundo, q, camara);
    salida = vec4(c * (1.0 - s.a) + s.rgb, 1.0);
})";

const char* kParticulasVs = R"(
uniform mat4 vp;
uniform vec3 camara, derecha, arriba;
uniform float metros_pixel;
out vec4 v_color;
out vec2 v_esquina;
flat out int v_id;
void main() {
    v_esquina = vec2(gl_VertexID & 1, gl_VertexID >> 1) - 0.5;
    v_id = gl_InstanceID;
    vec4 color;
    vec3 p = particula_vertice(gl_InstanceID, v_esquina, camara, derecha, arriba, metros_pixel, color);
    v_color = color;
    gl_Position = vp * vec4(p, 1.0);
})";

const char* kParticulasFs = R"(
in vec4 v_color;
in vec2 v_esquina;
flat in int v_id;
out vec4 salida;
void main() { salida = particula_color(v_color, v_esquina, v_id); })";

const char* kSalpicadurasVs = R"(
uniform mat4 vp;
uniform vec3 camara, derecha;
uniform float metros_pixel;
out vec4 v_color;
out vec3 v_forma;
flat out int v_id;
void main() {
    vec2 e = vec2(gl_VertexID & 1, gl_VertexID >> 1) - 0.5;
    vec4 color;
    float vida;
    int semilla;
    vec3 p = salpicadura_vertice(gl_InstanceID, e, camara, derecha, metros_pixel, color, vida, semilla);
    v_color = color;
    v_forma = vec3(e, vida);
    v_id = semilla;
    gl_Position = vp * vec4(p, 1.0);
})";

const char* kSalpicadurasFs = R"(
in vec4 v_color;
in vec3 v_forma;
flat in int v_id;
out vec4 salida;
void main() { salida = salpicadura_color(v_color, v_forma.xy, v_forma.z, v_id); })";

const char* kMapaVs = R"(
layout(location = 0) in vec3 posicion;
uniform vec4 mapa;
out float altura;
void main() {
    altura = (posicion.y - mapa.w) / ALTURAS_RANGO;
    gl_Position = vec4((posicion.xz - mapa.xy) * 2.0 / mapa.z, 1.0 - 2.0 * altura, 1.0);
})";

const char* kMapaFs = R"(
in float altura;
out vec4 salida;
void main() { salida = vec4(codificar_altura(altura), 1.0); })";

constexpr int kPixelesMapa = 512;
constexpr float kRangoMapa = 200;  // ALTURAS_RANGO en alturas.gdshaderinc

const char* kFinalFs = R"(#version 330 core
in vec2 uv;
out vec4 salida;
uniform sampler2D imagen;
uniform float exposicion, brillo, contraste, saturacion;
void main() {
    vec3 c = clamp(texture(imagen, uv).rgb * exposicion, 0.0, 1.0);
    c = mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    c = mix(vec3(0.5), c * brillo, contraste);
    c = mix(vec3(dot(vec3(1.0), c) * 0.33333), c, saturacion);
    salida = vec4(c, 1.0);
})";

struct Malla {
    std::vector<float> v;
    void caja(Vec3 centro, Vec3 medidas, Vec3 color) {
        for (int eje = 0; eje < 3; ++eje)
            for (float lado : {-1.0f, 1.0f})
                for (auto [a, b] : {std::pair{-1, -1}, {1, -1}, {1, 1}, {-1, -1}, {1, 1}, {-1, 1}}) {
                    float p[3], n[3] = {0, 0, 0};
                    p[eje] = n[eje] = lado;
                    p[(eje + 1) % 3] = float(a);
                    p[(eje + 2) % 3] = float(b);
                    vertice(centro + Vec3{p[0] * medidas.x / 2, p[1] * medidas.y / 2, p[2] * medidas.z / 2}, {n[0], n[1], n[2]}, color);
                }
    }
    void vertice(Vec3 p, Vec3 n, Vec3 c) { v.insert(v.end(), {p.x, p.y, p.z, n.x, n.y, n.z, c.x, c.y, c.z}); }
    void cono(Vec3 centro, float radioArriba, float radioAbajo, float alto, Vec3 color) {
        const int lados = 12;
        const float pendiente = (radioAbajo - radioArriba) / alto;
        for (int i = 0; i < lados; ++i) {
            Vec3 p[4], n[2];
            for (int k = 0; k < 2; ++k) {
                const float a = 2 * kPi * float(i + k) / lados, s = std::sin(a), c = std::cos(a);
                const float m = std::sqrt(1 + pendiente * pendiente);
                n[k] = {s / m, pendiente / m, c / m};
                p[k] = centro + Vec3{s * radioAbajo, -alto / 2, c * radioAbajo};
                p[k + 2] = centro + Vec3{s * radioArriba, alto / 2, c * radioArriba};
            }
            for (int k : {0, 1, 3, 0, 3, 2}) vertice(p[k], n[k & 1], color);
        }
    }
};

}  // namespace

void Camara::mirar(float dx, float dy) {
    giro = std::remainder(giro + dx, 2 * kPi);
    inclinacion = std::clamp(inclinacion + dy, -1.5f, 1.5f);
}

void Camara::avanzar(float metros) {
    ojo = ojo + ejes(*this).frente * metros;
    ojo.y = std::clamp(ojo.y, 0.3f, 60.0f);
    ojo.x = std::clamp(ojo.x, -90.0f, 90.0f);
    ojo.z = std::clamp(ojo.z, -90.0f, 90.0f);
}

int Vista::Programa::operator[](const char* n) {
    auto it = ubicacion.find(n);
    if (it == ubicacion.end()) it = ubicacion.emplace(n, glGetUniformLocation(id, n)).first;
    return it->second;
}

Vista::Programa Vista::compilar(const std::string& vs, const std::string& fs, const char* nombre) {
    Programa p;
    p.id = glCreateProgram();
    char registro[2048];
    GLint bien = 0;
    for (auto [tipo, texto] : {std::pair{GL_VERTEX_SHADER, &vs}, std::pair{GL_FRAGMENT_SHADER, &fs}}) {
        const GLuint s = glCreateShader(GLenum(tipo));
        const char* t = texto->c_str();
        glShaderSource(s, 1, &t, nullptr);
        glCompileShader(s);
        glGetShaderiv(s, GL_COMPILE_STATUS, &bien);
        if (!bien) {
            glGetShaderInfoLog(s, sizeof registro, nullptr, registro);
            throw std::runtime_error(std::string("Shader ") + nombre + ": " + registro);
        }
        glAttachShader(p.id, s);
        glDeleteShader(s);
    }
    glLinkProgram(p.id);
    glGetProgramiv(p.id, GL_LINK_STATUS, &bien);
    if (!bien) {
        glGetProgramInfoLog(p.id, sizeof registro, nullptr, registro);
        throw std::runtime_error(std::string("Shader ") + nombre + ": " + registro);
    }
    return p;
}

void Vista::iniciar() {
    const std::string alturas = compartido("alturas.gdshaderinc");
    const std::string mapa = recurso("mapa.gdshaderinc");
    const std::string part = alturas + mapa + recurso("particulas_comun.gdshaderinc");
    cielo_ = compilar(kPantallaVs, compartido("ruido.gdshaderinc") + recurso("cielo_comun.gdshaderinc") + kCieloFs, "cielo");
    escena_ = compilar(kEscenaVs, compartido("ruido.gdshaderinc") + recurso("alturas.gdshaderinc") + mapa + recurso("superficie_comun.gdshaderinc") + kEscenaFs, "escena");
    particulas_ = compilar(part + kParticulasVs, part + kParticulasFs, "particulas");
    salpicaduras_ = compilar(part + kSalpicadurasVs, part + kSalpicadurasFs, "salpicaduras");
    mapa_ = compilar(alturas + kMapaVs, alturas + kMapaFs, "mapa");
    final_ = compilar(kPantallaVs, kFinalFs, "final");

    // El mismo escenario que godot/demo.gd
    Malla m;
    const Vec3 suelo = aLineal({0.33f, 0.36f, 0.28f});
    for (auto [x, z] : {std::pair{-1, -1}, {-1, 1}, {1, 1}, {-1, -1}, {1, 1}, {1, -1}})
        m.vertice({x * 200.0f, 0, z * 200.0f}, {0, 1, 0}, suelo);
    const Vec3 madera = aLineal({0.36f, 0.26f, 0.17f});
    m.caja({-2.6f, 3, 0.5f}, {5, 0.2f, 4}, madera);
    for (float x : {-4.9f, -0.3f})
        for (float z : {-1.3f, 2.3f}) m.caja({x, 1.45f, z}, {0.18f, 2.9f, 0.18f}, madera);
    m.caja({2.2f, 0.35f, 1}, {1.4f, 0.7f, 1}, aLineal({0.42f, 0.40f, 0.37f}));
    for (int i = 0; i < 60; ++i) {
        const float a = float(i) * 2.39996f, d = 9 + float(i) * 1.3f, e = 0.8f + std::fmod(float(i) * 0.37f, 0.6f);
        const Vec3 pie{std::cos(a) * d, 0, std::sin(a) * d};
        m.cono(pie + Vec3{0, 0.6f * e, 0}, 0.18f * e, 0.18f * e, 1.2f * e, aLineal({0.30f, 0.21f, 0.14f}));
        m.cono(pie + Vec3{0, 2.3f * e, 0}, 0, 1.5f * e, 2.6f * e, aLineal({0.16f, 0.29f, 0.18f}));
        m.cono(pie + Vec3{0, 3.6f * e, 0}, 0, 1.1f * e, 2.2f * e, aLineal({0.18f, 0.33f, 0.20f}));
    }
    vertices_ = int(m.v.size() / 9);
    glGenVertexArrays(1, &vaoVacio_);
    glGenVertexArrays(1, &vaoEscena_);
    glGenBuffers(1, &vboEscena_);
    glBindVertexArray(vaoEscena_);
    glBindBuffer(GL_ARRAY_BUFFER, vboEscena_);
    glBufferData(GL_ARRAY_BUFFER, GLsizeiptr(m.v.size() * sizeof(float)), m.v.data(), GL_STATIC_DRAW);
    for (unsigned i = 0; i < 3; ++i) {
        glEnableVertexAttribArray(i);
        glVertexAttribPointer(i, 3, GL_FLOAT, GL_FALSE, 9 * sizeof(float), reinterpret_cast<void*>(size_t(i) * 3 * sizeof(float)));
    }
    glBindVertexArray(0);

    glGenTextures(1, &texMapa_);
    glBindTexture(GL_TEXTURE_2D, texMapa_);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, kPixelesMapa, kPixelesMapa, 0, GL_RGBA, GL_UNSIGNED_BYTE, nullptr);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glGenRenderbuffers(1, &profMapa_);
    glBindRenderbuffer(GL_RENDERBUFFER, profMapa_);
    glRenderbufferStorage(GL_RENDERBUFFER, GL_DEPTH_COMPONENT24, kPixelesMapa, kPixelesMapa);
    glGenFramebuffers(1, &fboMapa_);
    glBindFramebuffer(GL_FRAMEBUFFER, fboMapa_);
    glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, texMapa_, 0);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, profMapa_);
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
}

float Vista::dibujarMapa(const Clima& c, const Camara& cam) {
    float area = 0;
    for (auto& k : c.capas)
        if (k.activa && k.choca) area = std::max(area, k.area);
    if (c.nieve_suelo > 0 || c.humedad > 0) area = std::max(area, 40.0f);
    if (area <= 0) return 0;
    const float medida = area + 4;
    glBindFramebuffer(GL_FRAMEBUFFER, fboMapa_);
    glViewport(0, 0, kPixelesMapa, kPixelesMapa);
    glDisable(GL_SCISSOR_TEST);
    glDisable(GL_CULL_FACE);
    glDisable(GL_BLEND);
    glEnable(GL_DEPTH_TEST);
    glDepthFunc(GL_LEQUAL);
    glDepthMask(GL_TRUE);
    glClearColor(0, 0, 0, 1);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glUseProgram(mapa_.id);
    glUniform4f(mapa_["mapa"], cam.ojo.x, cam.ojo.z, medida, cam.ojo.y - kRangoMapa / 2);
    glBindVertexArray(vaoEscena_);
    glDrawArrays(GL_TRIANGLES, 0, vertices_);
    return medida;
}

void Vista::soltarImagenes() {
    for (unsigned* f : {&fboMs_, &fboHdr_, &fboFinal_}) glDeleteFramebuffers(1, f), *f = 0;
    for (unsigned* r : {&colorMs_, &profMs_}) glDeleteRenderbuffers(1, r), *r = 0;
    for (unsigned* t : {&hdr_, &final_tex_}) glDeleteTextures(1, t), *t = 0;
}

void Vista::terminar() {
    soltarImagenes();
    for (auto* p : {&cielo_, &escena_, &particulas_, &salpicaduras_, &mapa_, &final_}) glDeleteProgram(p->id);
    glDeleteVertexArrays(1, &vaoVacio_);
    glDeleteVertexArrays(1, &vaoEscena_);
    glDeleteBuffers(1, &vboEscena_);
    glDeleteFramebuffers(1, &fboMapa_);
    glDeleteTextures(1, &texMapa_);
    glDeleteRenderbuffers(1, &profMapa_);
}

void Vista::redimensionar(int ancho, int alto) {
    if (ancho == ancho_ && alto == alto_) return;
    soltarImagenes();
    ancho_ = ancho;
    alto_ = alto;
    GLint maximo = 0;
    glGetIntegerv(GL_MAX_SAMPLES, &maximo);
    const int muestras = std::min(maximo, 4);

    glGenFramebuffers(1, &fboMs_);
    glBindFramebuffer(GL_FRAMEBUFFER, fboMs_);
    glGenRenderbuffers(1, &colorMs_);
    glBindRenderbuffer(GL_RENDERBUFFER, colorMs_);
    glRenderbufferStorageMultisample(GL_RENDERBUFFER, muestras, GL_RGBA16F, ancho, alto);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_RENDERBUFFER, colorMs_);
    glGenRenderbuffers(1, &profMs_);
    glBindRenderbuffer(GL_RENDERBUFFER, profMs_);
    glRenderbufferStorageMultisample(GL_RENDERBUFFER, muestras, GL_DEPTH_COMPONENT24, ancho, alto);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, profMs_);

    auto textura = [&](unsigned& fbo, unsigned& tex, GLint formato) {
        glGenTextures(1, &tex);
        glBindTexture(GL_TEXTURE_2D, tex);
        glTexImage2D(GL_TEXTURE_2D, 0, formato, ancho, alto, 0, GL_RGBA, GL_FLOAT, nullptr);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
        glGenFramebuffers(1, &fbo);
        glBindFramebuffer(GL_FRAMEBUFFER, fbo);
        glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, tex, 0);
    };
    textura(fboHdr_, hdr_, GL_RGBA16F);
    textura(fboFinal_, final_tex_, GL_RGBA8);
}

std::vector<unsigned char> Vista::leer() const {
    std::vector<unsigned char> px(size_t(ancho_) * size_t(alto_) * 4);
    glBindFramebuffer(GL_READ_FRAMEBUFFER, fboFinal_);
    glPixelStorei(GL_PACK_ALIGNMENT, 1);
    glReadPixels(0, 0, ancho_, alto_, GL_RGBA, GL_UNSIGNED_BYTE, px.data());
    glBindFramebuffer(GL_READ_FRAMEBUFFER, 0);
    return px;
}

void Vista::soltarTextura(unsigned t) { glDeleteTextures(1, &t); }

unsigned Vista::copiar() const {
    unsigned t = 0;
    glGenTextures(1, &t);
    glBindTexture(GL_TEXTURE_2D, t);
    glBindFramebuffer(GL_READ_FRAMEBUFFER, fboFinal_);
    glCopyTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, 0, 0, ancho_, alto_, 0);
    glBindFramebuffer(GL_READ_FRAMEBUFFER, 0);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    return t;
}

unsigned Vista::dibujar(const Clima& c, const Simulacion& s, const Camara& cam, int ancho, int alto, bool escenario) {
    ancho = std::max(ancho, 1);
    alto = std::max(alto, 1);
    redimensionar(ancho, alto);
    const Ejes e = ejes(cam);
    const float aspecto = float(ancho) / float(alto), tangente = std::tan(cam.campo * kPi / 360);
    const Mat4 vp = vistaProyeccion(cam, aspecto);
    auto v3 = [](int u, Vec3 v) { glUniform3f(u, v.x, v.y, v.z); };
    auto col = [&](int u, const Color& k) { v3(u, aLineal(k)); };

    const float medidaMapa = escenario ? dibujarMapa(c, cam) : 0;
    glBindFramebuffer(GL_FRAMEBUFFER, fboMs_);
    glViewport(0, 0, ancho, alto);
    glDisable(GL_SCISSOR_TEST);
    glDisable(GL_CULL_FACE);
    glDisable(GL_BLEND);
    glDisable(GL_DEPTH_TEST);
    glDepthMask(GL_TRUE);
    glClear(GL_DEPTH_BUFFER_BIT);

    // Cielo
    Programa& k = cielo_;
    glUseProgram(k.id);
    glBindVertexArray(vaoVacio_);
    v3(k["derecha"], e.derecha);
    v3(k["arriba"], e.arriba);
    v3(k["frente"], e.frente);
    glUniform2f(k["tangente"], tangente * aspecto, tangente);
    col(k["cielo_arriba"], c.cielo_arriba);
    col(k["cielo_horizonte"], c.cielo_horizonte);
    col(k["cielo_suelo"], c.cielo_suelo);
    col(k["nubes_color_luz"], c.nubes_color_luz);
    col(k["nubes_color_sombra"], c.nubes_color_sombra);
    col(k["sol_color"], c.sol_color);
    col(k["niebla_color"], c.niebla_color);
    col(k["rayos_color"], c.rayos_color);
    glUniform1f(k["estrellas"], c.estrellas);
    glUniform1f(k["nubes_cobertura"], c.nubes_cobertura);
    glUniform1f(k["nubes_opacidad"], c.nubes_opacidad);
    glUniform1f(k["nubes_suavidad"], c.nubes_suavidad);
    glUniform1f(k["nubes_escala"], c.nubes_escala);
    glUniform1f(k["nubes_detalle"], c.nubes_detalle);
    glUniform2f(k["nubes_desplazamiento"], s.nubesX, s.nubesY);
    v3(k["sol_direccion"], s.sol);
    glUniform1f(k["sol_tamano"], c.sol_tamano);
    glUniform1f(k["sol_halo"], c.sol_halo);
    glUniform1f(k["niebla_cielo"], c.niebla_activa ? c.niebla_cielo * c.intensidad : 0);
    col(k["aurora_color_a"], c.aurora_color_a);
    col(k["aurora_color_b"], c.aurora_color_b);
    glUniform1f(k["cirros"], c.cirros);
    glUniform1f(k["arcoiris"], c.arcoiris);
    glUniform1f(k["aurora"], c.aurora);
    glUniform1f(k["tornado"], c.tornado);
    glUniform1f(k["tornado_azimut"], c.tornado_azimut);
    glUniform1f(k["fase_cielo"], s.faseCielo);
    glUniform1i(k["luna"], c.luna);
    glUniform1f(k["destello"], s.destello);
    glUniform1f(k["rayo_azimut"], s.rayoAzimut);
    glUniform1f(k["rayo_semilla"], s.rayoSemilla);
    glUniform1f(k["rayo_visible"], c.rayos_visibles ? 1.0f : 0.0f);
    glDrawArrays(GL_TRIANGLES, 0, 3);

    // Escenario
    glEnable(GL_DEPTH_TEST);
    glDepthFunc(GL_LEQUAL);
    if (escenario) {
        Programa& p = escena_;
        glUseProgram(p.id);
        glUniformMatrix4fv(p["vp"], 1, GL_FALSE, vp.data());
        v3(p["camara"], cam.ojo);
        v3(p["sol"], s.sol);
        v3(p["luz_sol"], aLineal(c.sol_color) * s.energiaSol);
        v3(p["rayo"], direccion(s.rayoAzimut * 180 / kPi, 50));
        v3(p["luz_rayo"], aLineal(c.rayos_color) * s.destello);
        v3(p["luz_ambiente"], aLineal(c.ambiente_color) * c.ambiente_energia);
        col(p["niebla"], c.niebla_color);
        const float n = c.niebla_activa ? c.intensidad : 0;
        glUniform1f(p["densidad"], c.niebla_densidad * n);
        glUniform1f(p["altura"], c.niebla_altura);
        glUniform1f(p["densidad_altura"], c.niebla_densidad_altura * n);
        glUniform1f(p["nieve_suelo"], c.nieve_suelo * c.intensidad);
        col(p["nieve_color"], c.nieve_color);
        glUniform1f(p["humedad"], c.humedad * c.intensidad);
        glUniform1f(p["charcos"], c.charcos * c.intensidad);
        v3(p["reflejo_bajo"], s.reflejoBajo);
        v3(p["reflejo_alto"], s.reflejoAlto);
        glUniform4f(p["mapa"], cam.ojo.x, cam.ojo.z, medidaMapa, cam.ojo.y - kRangoMapa / 2);
        glUniform1i(p["mapa_alturas"], 0);
        glActiveTexture(GL_TEXTURE0);
        glBindTexture(GL_TEXTURE_2D, texMapa_);
        glBindVertexArray(vaoEscena_);
        glDrawArrays(GL_TRIANGLES, 0, vertices_);
    }

    // Partículas
    glBindVertexArray(vaoVacio_);
    glEnable(GL_BLEND);
    glDepthMask(GL_FALSE);
    Programa& p = particulas_;
    glUseProgram(p.id);
    glUniformMatrix4fv(p["vp"], 1, GL_FALSE, vp.data());
    v3(p["camara"], cam.ojo);
    v3(p["derecha"], e.derecha);
    v3(p["arriba"], e.arriba);
    glUniform1f(p["metros_pixel"], 2 * tangente / float(alto));
    v3(p["luz"], s.luz);
    glActiveTexture(GL_TEXTURE0);
    glBindTexture(GL_TEXTURE_2D, texMapa_);
    glUniform1i(p["mapa_alturas"], 0);
    auto ponerMapa = [&](Programa& q, bool choca) {
        glUniform4f(q["mapa"], cam.ojo.x, cam.ojo.z, choca ? medidaMapa : 0, cam.ojo.y - kRangoMapa / 2);
    };
    for (size_t i = 0; i < c.capas.size() && i < s.capas.size(); ++i) {
        const Capa& q = c.capas[i];
        const int n = int(float(q.densidad) * c.intensidad);
        if (!q.activa || n <= 0) continue;
        const EstadoCapa& t = s.capas[i];
        glBlendFunc(GL_SRC_ALPHA, q.aditivo ? GL_ONE : GL_ONE_MINUS_SRC_ALPHA);
        ponerMapa(p, q.choca);
        glUniform3f(p["caja"], q.area, q.altura, q.area);
        v3(p["desplazamiento"], t.desplazamiento);
        v3(p["velocidad_total"], t.velocidad);
        glUniform1f(p["variacion_velocidad"], q.variacion_velocidad);
        glUniform1f(p["vaiven"], q.vaiven);
        glUniform1f(p["fase_vaiven"], t.vaiven);
        glUniform1f(p["fase_giro"], t.giro);
        glUniform1f(p["volteo"], q.volteo);
        glUniform1f(p["tamano"], q.tamano);
        glUniform1f(p["variacion_tamano"], q.variacion_tamano);
        glUniform1f(p["estiramiento"], q.estiramiento);
        glUniform1i(p["forma"], q.forma);
        glUniform1f(p["suavidad"], q.suavidad);
        col(p["color_a"], q.color_a);
        col(p["color_b"], q.color_b);
        glUniform1f(p["opacidad"], q.opacidad);
        glUniform1f(p["brillo"], q.brillo);
        glUniform1f(p["parpadeo"], q.parpadeo);
        glUniform1f(p["fase_parpadeo"], t.parpadeo);
        glDrawArraysInstanced(GL_TRIANGLE_STRIP, 0, 4, n);
    }

    // Salpicaduras
    Programa& sp = salpicaduras_;
    glUseProgram(sp.id);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glUniformMatrix4fv(sp["vp"], 1, GL_FALSE, vp.data());
    v3(sp["camara"], cam.ojo);
    v3(sp["derecha"], e.derecha);
    glUniform1f(sp["metros_pixel"], 2 * tangente / float(alto));
    v3(sp["luz"], s.luz);
    glUniform1i(sp["mapa_alturas"], 0);
    ponerMapa(sp, true);
    for (size_t i = 0; i < c.capas.size() && i < s.capas.size() && medidaMapa > 0; ++i) {
        const Capa& q = c.capas[i];
        const int n = int(float(q.salpicaduras) * c.intensidad);
        if (!q.activa || !q.choca || q.densidad <= 0 || n <= 0) continue;
        glUniform3f(sp["caja"], q.area, q.altura, q.area);
        glUniform1f(sp["fase_salpicadura"], s.capas[i].salpicadura);
        glUniform1f(sp["salpicadura_tamano"], q.salpicadura_tamano);
        col(sp["color_a"], q.color_a);
        col(sp["color_b"], q.color_b);
        glUniform1f(sp["opacidad"], q.opacidad);
        glUniform1f(sp["brillo"], q.brillo);
        glDrawArraysInstanced(GL_TRIANGLE_STRIP, 0, 4, n);
    }
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
    glDisable(GL_DEPTH_TEST);

    // Imagen final
    glBindFramebuffer(GL_READ_FRAMEBUFFER, fboMs_);
    glBindFramebuffer(GL_DRAW_FRAMEBUFFER, fboHdr_);
    glBlitFramebuffer(0, 0, ancho, alto, 0, 0, ancho, alto, GL_COLOR_BUFFER_BIT, GL_NEAREST);
    glBindFramebuffer(GL_FRAMEBUFFER, fboFinal_);
    Programa& f = final_;
    glUseProgram(f.id);
    glActiveTexture(GL_TEXTURE0);
    glBindTexture(GL_TEXTURE_2D, hdr_);
    glUniform1i(f["imagen"], 0);
    glUniform1f(f["exposicion"], c.exposicion);
    glUniform1f(f["brillo"], c.brillo_imagen);
    glUniform1f(f["contraste"], c.contraste);
    glUniform1f(f["saturacion"], c.saturacion);
    glDrawArrays(GL_TRIANGLES, 0, 3);
    glBindVertexArray(0);
    glUseProgram(0);
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    return final_tex_;
}
