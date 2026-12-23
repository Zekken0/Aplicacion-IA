#pragma once
#include <glad/gl.h>
#include "math3d.h"
#include "params.h"
#include <string>
#include <unordered_map>

struct Program {
	GLuint id = 0;
	std::unordered_map<std::string, GLint> loc;
	GLint at(const std::string& n);
	void use() const { glUseProgram(id); }
	void set(const char* n, float v) { glUniform1f(at(n), v); }
	void set(const char* n, int v) { glUniform1i(at(n), v); }
	void set(const char* n, Vec3 v) { glUniform3f(at(n), v.x, v.y, v.z); }
	void set(const char* n, const Mat4& m) { glUniformMatrix4fv(at(n), 1, GL_FALSE, m.m); }
	void set(const ParamSet& s);          // todos los parametros de shader
};
// Une uniforms + nucleo compartido + envoltorio de shaders/app
Program loadProgram(const std::string& vert, const std::string& frag, const std::vector<const ParamSet*>& sets);

struct Target {                            // textura a la que se dibuja
	GLuint fbo = 0, tex = 0, depth = 0; int w = 0, h = 0;
	void resize(int w, int h, GLenum format, bool withDepth, bool mips = false);
	void bind() const { glBindFramebuffer(GL_FRAMEBUFFER, fbo); glViewport(0, 0, w, h); }
};
