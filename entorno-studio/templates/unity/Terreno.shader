Shader "Entorno/Terreno" {
	Properties {
		_Corriente ("Mapa de corriente", 2D) = "black" {}
		snow_line ("Altura de la nieve", Float) = @SNOW@
	}
	SubShader {
		Tags { "RenderType"="Opaque" }
		Pass {
			CGPROGRAM
			#pragma vertex vert
			#pragma fragment frag
			#pragma target 3.5
			#include "UnityCG.cginc"
			#include "Comun.cginc"
			sampler2D _Corriente;
			float snow_line;
@CODE@
			#include "Luz.cginc"
			struct v2f { float4 pos : SV_POSITION; float3 p : TEXCOORD0; float3 n : TEXCOORD1; float2 uv : TEXCOORD2; };
			v2f vert(appdata_base v) {
				v2f o; o.p = float3(-v.vertex.x, v.vertex.yz); o.n = float3(-v.normal.x, v.normal.yz); o.uv = v.texcoord.xy;
				o.pos = UnityObjectToClipPos(v.vertex); return o;
			}
			float4 frag(v2f i) : SV_Target {
				float3 n = normalize(i.n), l = float3(-_EntornoSolDir.x, _EntornoSolDir.yz);
				float wet = smoothstep(0.03, 0.15, tex2D(_Corriente, i.uv).a);
				float3 alb = terrain_wet(terrain_color(i.p, n), wet, noise2(i.p.xz * 6.0));
				return float4(alb * (max(dot(n, l), 0.0) * _EntornoSolColor.rgb + ambiente(n)), 1.0);
			}
			ENDCG
		}
	}
	Fallback "VertexLit"
}
