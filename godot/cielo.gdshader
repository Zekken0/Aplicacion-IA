shader_type sky;

#include "cielo_comun.gdshaderinc"
#include "salida.gdshaderinc"

void sky() {
	COLOR = a_salida(color_cielo(EYEDIR));
}
