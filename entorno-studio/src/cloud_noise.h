#pragma once
#include <vector>
// Ruido 3D de 128x128x128 que se repite, guardado como una imagen de 16x8 cortes (con 1 pixel de borde).
// R = forma (bultos), G = detalle fino (burbujas), B = suave. La usan la app y todos los motores.
constexpr int kCloudAtlasW = 16 * 130, kCloudAtlasH = 8 * 130;   // 128 cortes de 128x128 con 1 pixel de borde
const std::vector<unsigned char>& cloudNoiseAtlas();   // RGBA
