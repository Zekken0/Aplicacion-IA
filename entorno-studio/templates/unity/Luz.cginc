// Luz común a los materiales de Entorno. SolEntorno.cs rellena estas variables con la
// luz de la escena; así funciona igual en Built-in y en URP.
float4 _EntornoSolDir;   // hacia el sol
float4 _EntornoSolColor;
float _EntornoAmbiente;
sampler2D _EntornoCielo;
float3 cielo(float3 d, float lod) {   // d en el espacio de Entorno Studio
	float2 uv = float2(atan2(d.x, -d.z) / 6.2831853 + 0.5, 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.14159265);
	return tex2Dlod(_EntornoCielo, float4(uv, 0.0, lod)).rgb;
}
float3 ambiente(float3 n) {
	return (cielo(float3(0.0, 1.0, 0.0), 9.0) * (0.5 + 0.5 * n.y) + cielo(normalize(float3(n.x, 0.25, n.z)), 8.0) * 0.5) * 0.8 * _EntornoAmbiente;
}
