#pragma once
#include <vector>
// Ruido 3D de 64x64x64 que se repite, guardado como una imagen de 8x8 cortes (con 1 pixel de borde).
// R = forma (bultos), G = detalle fino (burbujas), B = suave. La usan la app y todos los motores.
constexpr int kCloudAtlas = 528;
const std::vector<unsigned char>& cloudNoiseAtlas();   // RGBA
