Shader "Entorno/Superficie" {
	Properties {
@PROPERTIES@
		outline_width ("Contorno", Range(0, 0.2)) = @OUTLINE_WIDTH@
		outline_color ("Color del contorno", Color) = @OUTLINE_COLOR@
	}
	SubShader {
		Tags { "RenderType"="@KIND@" "Queue"="@QUEUE@" }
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
@BLEND@			CGPROGRAM
			#pragma vertex vert
			#pragma fragment frag
			v2f vert(appdata_base v) { return surfVert(v, 0.0); }
			float4 frag(v2f i) : SV_Target {
				float3 p = surf_snap(i.local);
				clip(surf_cut(p));
				float3 b = surf_facet(normalize(i.nrm), ddx(i.local), ddy(i.local));
				float3 n0 = UnityObjectToWorldNormal(b), n = UnityObjectToWorldNormal(surf_normal(p, b));
				float3 v = normalize(_WorldSpaceCameraPos - i.world);
				float3 l = _EntornoSolDir.xyz, sun = _EntornoSolColor.rgb;
				float ndv = max(dot(n, v), 0.0), top = surf_top(p, n.y), wet = surf_wet(p, n0.y) * (1.0 - top), metal = metalness * (1.0 - top);
				n = normalize(lerp(n, n0, wet * 0.7));
				float pat = surf_pattern(p), rough = surf_layers_rough(surf_roughness(p), top, wet), coat = surf_coat(dot(n0, v));
				float3 alb = surf_layers(surf_albedo(p, pat), top, wet, ndv);
				float3 c = alb * (1.0 - metal) * surf_shade(n, v, l, i.local, i.pos.xy, 1.0, _Time.y) * sun;
				c += alb * surf_through(n, l, v) * sun + fill_light * alb * (1.0 - metal) * ambiente(float3(-n.x, n.y, n.z));
				float3 s = surf_specular(n, l, v, UnityObjectToWorldNormal(float3(0.0, 1.0, 0.0)), alb, rough, 1.0) * sun;
				float3 f0 = lerp(gray3(0.08 * specular_level), alb, metal);
				float3 fr = f0 + (max(gray3(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
				float3 r = reflect(-v, n); r.x = -r.x;
				float3 r0 = reflect(-v, n0); r0.x = -r0.x;
				s += fill_light * cielo(r, rough * 8.0) * fr * _EntornoAmbiente * (1.0 - 0.6 * stylize * (1.0 - metal));
				c = c * (1.0 - coat) + surf_rim(ndv) + surf_emission(p, pat, _Time.y) + surf_burn(p);
				s = s * (1.0 - coat) + coat * cielo(r0, coat_roughness * 8.0) * _EntornoAmbiente + surf_gloss(n0, l, v, p, 1.0) * sun;
				float a = surf_alpha(ndv);
				return float4(c * a + s, a + (1.0 - a) * sat1(luma(s)) * 0.6);
			}
			ENDCG
		}
@OUTLINE_PASS@
	}
	Fallback "VertexLit"
}
