#pragma once
// Ficheros incluidos dentro del ejecutable (ver cmake/embed.cmake).
#include <cstddef>
#include <string>
struct EmbeddedFile { const char* name; const unsigned char* data; size_t size; };
extern const EmbeddedFile kEmbedded[];
const EmbeddedFile& embeddedFile(const std::string& name);
std::string embeddedText(const std::string& name);   // con saltos de linea \n
