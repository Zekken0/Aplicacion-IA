// Reproduce los sonidos del clima en la vista previa.
#pragma once
#include <memory>
#include "clima.h"

class Audio {
public:
    Audio();   // no falla si el equipo no tiene salida de sonido
    ~Audio();
    bool disponible() const;
    void actualizar(const Clima& c, float fuerzaViento, bool silencio);
    void trueno(float volumen);
private:
    struct Motor;
    std::unique_ptr<Motor> m_;
};
