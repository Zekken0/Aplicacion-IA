Shader "Entorno/Agua" {
	Properties {
		_Corriente ("Mapa de corriente", 2D) = "gray" {}
		flow_max ("Velocidad maxima", Float) = @FLOW_MAX@
		depth_max ("Profundidad maxima", Float) = @DEPTH_MAX@
@PROPERTIES@
	}
	SubShader {
		Tags { "Queue"="Transparent" "RenderType"="Transparent" }
		Blend One OneMinusSrcAlpha
		Cull Off
		Pass {
			CGPROGRAM
			#pragma vertex vert
			#pragma fragment frag
			#pragma target 3.5
			#include "UnityCG.cginc"
			#include "Comun.cginc"
			sampler2D _Corriente;
			float flow_max, depth_max;
@UNIFORMS@
@CODE@
			#include "Luz.cginc"
			float4 readFlow(float4 t) { return float4((t.rg * 255.0 - 128.0) / 127.0 * flow_max, t.b, t.a * t.a * depth_max); }
			struct v2f { float4 pos : SV_POSITION; float3 p : TEXCOORD0; float3 n : TEXCOORD1; float2 uv : TEXCOORD2; float3 view : TEXCOORD3; };
			// Unity invierte X al importar el OBJ: aquí se deshace para usar las mismas fórmulas
			float3 flipX(float3 v) { return float3(-v.x, v.y, v.z); }
			v2f vert(appdata_base v) {
				v2f o;
				o.p = flipX(v.vertex.xyz); o.n = flipX(v.normal); o.uv = v.texcoord.xy;
				float d = readFlow(tex2Dlod(_Corriente, float4(o.uv, 0.0, 0.0))).w;
				float4 q = float4(v.vertex.xyz, 1.0);
				q.y += water_wave(o.p.xz, d, _Time.y);
				o.view = flipX(mul(unity_WorldToObject, float4(_WorldSpaceCameraPos, 1.0)).xyz - q.xyz);
				o.pos = UnityObjectToClipPos(q);
				return o;
			}
			float4 frag(v2f i) : SV_Target {
				float4 f = readFlow(tex2D(_Corriente, i.uv));
				clip(f.w - 0.004);
				float3 n = normalize(i.n), v = normalize(i.view);
				float3 l = flipX(normalize(mul((float3x3)unity_WorldToObject, _EntornoSolDir.xyz)));
				float3 nn = water_normal(i.p, n, f.xy, f.w, _Time.y);
				float3 r = reflect(-v, nn); r.y = abs(r.y);
				return water_shade(i.p, n, v, l, _EntornoSolColor.rgb, ambiente(nn), cielo(r, water_roughness * 8.0) * _EntornoAmbiente, nn, f.xy, f.z, f.w, _Time.y);
			}
			ENDCG
		}
	}
}
