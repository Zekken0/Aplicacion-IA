#include "gl.h"
#include "embedded.h"
#include <stdexcept>

GLint Program::at(const std::string& n) {
	auto it = loc.find(n);
	if (it != loc.end()) return it->second;
	return loc[n] = glGetUniformLocation(id, n.c_str());
}
void Program::set(const ParamSet& s) {
	for (auto& p : s.items) {
		if (!p.shader) continue;
		if (p.type == Param::Color) glUniform3f(at(p.key), srgbToLinear(p.v[0]), srgbToLinear(p.v[1]), srgbToLinear(p.v[2]));
		else glUniform1f(at(p.key), p.v[0]);
	}
}

static GLuint compile(GLenum type, const std::string& file, const std::vector<const ParamSet*>& sets) {
	std::string body = embeddedText("shaders/app/" + file), src = "#version 330 core\n";
	std::string first = body.substr(0, body.find('\n')) + " ";
	if (first.rfind("//@use", 0) == 0) {
		src += embeddedText("shaders/common.glsl");
		auto uses = [&](const char* w) { return first.find(std::string(" ") + w + " ") != std::string::npos; };
		const char* names[3][2] = {{"sky", "cielo"}, {"surface", "superficie"}, {"water", "agua"}};
		for (auto& n : names) if (uses(n[0])) {
			for (auto* s : sets) if (s->id == n[1]) for (auto& p : s->items) if (p.shader)
				src += std::string("uniform ") + (p.type == Param::Color ? "vec3 " : "float ") + p.key + ";\n";
			if (n[1] == std::string("cielo")) src += "uniform sampler2D cloud_noise;\nvec4 cloud_tap(vec2 uv) { return textureLod(cloud_noise, uv, 0.0); }\n";
			if (n[1] == std::string("agua")) src += "uniform vec4 drops[16];\n";
			src += embeddedText(std::string("shaders/") + n[0] + "_core.glsl");
		}
		if (uses("clima")) src += embeddedText("shaders/clima/ruido.gdshaderinc") + embeddedText("shaders/clima/fenomenos.gdshaderinc");
		if (uses("particulas")) src += embeddedText("shaders/clima/mapa_app.glsl") + embeddedText("shaders/clima/particulas_comun.gdshaderinc");
		if (uses("suelo")) src += embeddedText("shaders/clima/ruido.gdshaderinc") + embeddedText("shaders/clima/mapa_app.glsl") + embeddedText("shaders/clima/superficie_comun.gdshaderinc");
		if (uses("light")) src += embeddedText("shaders/app/lighting.glsl");
	}
	src += body;
	GLuint s = glCreateShader(type); const char* c = src.c_str();
	glShaderSource(s, 1, &c, nullptr); glCompileShader(s);
	GLint ok = 0; glGetShaderiv(s, GL_COMPILE_STATUS, &ok);
	if (!ok) { char log[4096]; glGetShaderInfoLog(s, sizeof log, nullptr, log); throw std::runtime_error("Shader " + file + ":\n" + log); }
	return s;
}
Program loadProgram(const std::string& vert, const std::string& frag, const std::vector<const ParamSet*>& sets) {
	Program p; p.id = glCreateProgram();
	GLuint v = compile(GL_VERTEX_SHADER, vert, sets), f = compile(GL_FRAGMENT_SHADER, frag, sets);
	glAttachShader(p.id, v); glAttachShader(p.id, f); glLinkProgram(p.id);
	GLint ok = 0; glGetProgramiv(p.id, GL_LINK_STATUS, &ok);
	if (!ok) { char log[4096]; glGetProgramInfoLog(p.id, sizeof log, nullptr, log); throw std::runtime_error("Enlazando " + vert + " + " + frag + ":\n" + log); }
	glDeleteShader(v); glDeleteShader(f);
	return p;
}

void Target::resize(int nw, int nh, GLenum format, bool withDepth, bool mips) {
	nw = std::max(nw, 1); nh = std::max(nh, 1);
	if (fbo && nw == w && nh == h) return;
	if (!fbo) { glGenFramebuffers(1, &fbo); glGenTextures(1, &tex); if (withDepth) glGenTextures(1, &depth); }
	w = nw; h = nh;
	glBindTexture(GL_TEXTURE_2D, tex);
	bool ldr = format == GL_RGBA8;
	glTexImage2D(GL_TEXTURE_2D, 0, format, w, h, 0, GL_RGBA, ldr ? GL_UNSIGNED_BYTE : GL_FLOAT, nullptr);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, mips ? GL_LINEAR_MIPMAP_LINEAR : GL_LINEAR);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, mips ? GL_REPEAT : GL_CLAMP_TO_EDGE);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
	glBindFramebuffer(GL_FRAMEBUFFER, fbo);
	glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, tex, 0);
	if (withDepth) {
		glBindTexture(GL_TEXTURE_2D, depth);
		glTexImage2D(GL_TEXTURE_2D, 0, GL_DEPTH_COMPONENT24, w, h, 0, GL_DEPTH_COMPONENT, GL_FLOAT, nullptr);
		for (GLenum f : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, f, GL_NEAREST);
		for (GLenum f : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, f, GL_CLAMP_TO_EDGE);
		glFramebufferTexture2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_TEXTURE_2D, depth, 0);
	}
	if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE) throw std::runtime_error("La tarjeta grafica no admite el formato de imagen necesario");
}
