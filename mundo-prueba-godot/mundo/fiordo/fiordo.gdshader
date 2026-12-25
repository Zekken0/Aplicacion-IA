shader_type spatial;
#include "fiordo.gdshaderinc"
uniform sampler2D ruido : filter_linear_mipmap, repeat_enable;
varying vec3 pos;

void vertex() { pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }

void fragment() {
	vec3 n = fiordo_n(pos.xz);
	float mojado, cerca = 1.0 - smoothstep(0.8, 3.2, length(fwidth(pos.xz)));
	ALBEDO = fiordo_color(pos, n, ruido, TIME, cerca, mojado);
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	ROUGHNESS = 0.95;
	SPECULAR = 0.12;
}
