#pragma once
#include "params.h"
// Proyecto .entorno: texto con una linea "herramienta.clave valores" por parametro.
void saveProject(const std::string& path, const std::vector<ParamSet*>& sets);
void loadProject(const std::string& path, const std::vector<ParamSet*>& sets);
