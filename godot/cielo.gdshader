shader_type sky;

#include "ruido.gdshaderinc"
#include "cielo_comun.gdshaderinc"
#include "salida.gdshaderinc"

void sky() {
	COLOR = a_salida(color_cielo(EYEDIR));
}
