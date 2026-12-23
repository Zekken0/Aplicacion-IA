#pragma once
#include <string>
// Ventanas de "Abrir / Guardar" de Windows. En otros sistemas devuelven "" y se usa el campo de texto.
bool haveDialogs();
std::string openFileDialog(const char* title, const char* filterName, const char* pattern);
std::string saveFileDialog(const char* title, const char* filterName, const char* pattern, const char* ext);
std::string pickFolderDialog(const char* title);
void showFolder(const std::string& path);
std::string documentsFolder();
