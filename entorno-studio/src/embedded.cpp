#include "embedded.h"
#include <stdexcept>

const EmbeddedFile& embeddedFile(const std::string& name) {
	for (const EmbeddedFile* f = kEmbedded; f->name; f++) if (name == f->name) return *f;
	throw std::runtime_error("Falta el fichero interno " + name);
}
std::string embeddedText(const std::string& name) {
	auto& f = embeddedFile(name);
	std::string s((const char*)f.data, f.size), r;
	for (char c : s) if (c != '\r') r += c;
	return r;
}
