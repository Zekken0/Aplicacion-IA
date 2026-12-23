#pragma once
#include "params.h"
#include "water_sim.h"
// Proyecto .entorno: cabecera de texto (clave = valores) + terreno y agua en binario.
void saveProject(const std::string& path, const std::vector<ParamSet*>& sets, const WaterSim& sim, float snowLine);
void loadProject(const std::string& path, const std::vector<ParamSet*>& sets, WaterSim& sim, float& snowLine);
