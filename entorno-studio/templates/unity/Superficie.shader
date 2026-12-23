Shader "Entorno/Superficie" {
	Properties {
@PROPERTIES@
		outline_width ("Contorno", Range(0, 0.2)) = @OUTLINE_WIDTH@
		outline_color ("Color del contorno", Color) = @OUTLINE_COLOR@
	}
	SubShader {
		Tags { "RenderType"="Opaque" }
		CGINCLUDE
		#pragma target 3.5
		#include "UnityCG.cginc"
		#include "Comun.cginc"
@UNIFORMS@
		float outline_width;
		float3 outline_color;
@CODE@
		#include "Luz.cginc"
		struct v2f { float4 pos : SV_POSITION; float3 local : TEXCOORD0; float3 world : TEXCOORD1; float3 nrm : TEXCOORD2; };
		v2f surfVert(appdata_base v, float grow) {
			v2f o;
			o.local = v.vertex.xyz; o.nrm = v.normal;
			float3 p = v.vertex.xyz + surf_wind(v.vertex.xyz, _Time.y) + v.normal * grow;
			o.world = mul(unity_ObjectToWorld, float4(p, 1.0)).xyz;
			o.pos = UnityObjectToClipPos(float4(p, 1.0));
			return o;
		}
		ENDCG
		Pass {
			CGPROGRAM
			#pragma vertex vert
			#pragma fragment frag
			v2f vert(appdata_base v) { return surfVert(v, 0.0); }
			float4 frag(v2f i) : SV_Target {
				float3 p = surf_snap(i.local);
				float3 n = UnityObjectToWorldNormal(surf_normal(p, surf_facet(normalize(i.nrm), ddx(i.local), ddy(i.local))));
				float3 v = normalize(_WorldSpaceCameraPos - i.world);
				float3 l = _EntornoSolDir.xyz, sun = _EntornoSolColor.rgb;
				float pat = surf_pattern(p), rough = surf_roughness(p), ndv = max(dot(n, v), 0.0);
				float3 alb = surf_albedo(p, pat);
				float3 c = alb * (1.0 - metalness) * surf_shade(n, v, l, i.local, i.pos.xy, 1.0, _Time.y) * sun;
				c += surf_specular(n, l, v, alb, rough, 1.0) * sun + alb * surf_through(n, l, v) * sun;
				float3 f0 = lerp(gray3(0.08 * specular_level), alb, metalness);
				float3 fr = f0 + (max(gray3(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
				float3 r = reflect(-v, n); r.x = -r.x;
				c += fill_light * (alb * (1.0 - metalness) * ambiente(float3(-n.x, n.y, n.z)) + cielo(r, rough * 8.0) * fr * _EntornoAmbiente * (1.0 - 0.6 * stylize * (1.0 - metalness)));
				c += surf_rim(ndv) + surf_emission(p, pat, _Time.y);
				return float4(c, 1.0);
			}
			ENDCG
		}
@OUTLINE_PASS@
	}
	Fallback "VertexLit"
}
