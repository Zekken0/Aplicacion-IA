Shader "Entorno/Agua" {
	Properties {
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
			sampler2D _CameraDepthTexture;
			float4 drops[16];
@UNIFORMS@
@CODE@
			#include "Luz.cginc"
			// Unity usa el eje X al revés que Entorno Studio
			float3 flipX(float3 v) { return float3(-v.x, v.y, v.z); }
			struct v2f { float4 pos : SV_POSITION; float3 rest : TEXCOORD0; float3 world : TEXCOORD1; float4 screen : TEXCOORD2; };
			v2f vert(appdata_base v) {
				v2f o;
				o.rest = flipX(mul(unity_ObjectToWorld, float4(v.vertex.xyz, 1.0)).xyz);
				o.world = o.rest + water_displace(o.rest.xz, _Time.y);
				o.pos = mul(UNITY_MATRIX_VP, float4(flipX(o.world), 1.0));
				o.screen = ComputeScreenPos(o.pos);
				o.screen.z = -mul(UNITY_MATRIX_V, float4(flipX(o.world), 1.0)).z;
				return o;
			}
			float4 frag(v2f i) : SV_Target {
				float time = _Time.y;
				float2 p = water_pixel(i.rest.xz), flow = water_flow_dir() * flow_speed;
				float3 eye = flipX(_WorldSpaceCameraPos), v = normalize(eye - i.world), l = flipX(_EntornoSolDir.xyz), sun = _EntornoSolColor.rgb;
				float dist = length(eye - i.world);
				float4 wave = water_wave(p, time, dist);
				float3 wn = wave.xyz;
				float3 f = normalize(cross(ddx(i.world), ddy(i.world)));
				wn = normalize(lerp(wn, f.y < 0.0 ? -f : f, low_poly));
				float3 n = water_normal(p, wn, flow, time, dist);
				// punto del fondo que se ve a través del agua
				float eyeDepth = LinearEyeDepth(tex2D(_CameraDepthTexture, i.screen.xy / i.screen.w).r);
				float3 hit = eye - v * dist * eyeDepth / max(i.screen.z, 0.001);
				float path = clamp(length(hit - i.world), 0.0, 200.0), depth = max(i.world.y - hit.y, 0.0);
				float crest = wave.w / max(wave_height * 0.5, 0.05);
				float3 trans = water_transmit(path), caus = water_caustics(hit, l, depth, time, (1.0 - water_far(dist)) * luma(water_transmit(path))), amb = ambiente(float3(0.0, 1.0, 0.0));
				float3 sunlit = sun * (0.35 + 0.65 * max(dot(n, l), 0.0));
				float opac = 1.0 - luma(trans);
				float3 body = water_body(depth) * (sunlit * 0.45 + amb * 0.75) * opac + shallow_color * sun * water_backlight(l, v, crest) * 0.5;
				body += caus * trans * sun * 0.12;
				float3 r = reflect(-v, n); r.y = abs(r.y);
				float fr = clamp(water_fresnel(dot(n, v)) * reflection, 0.0, 1.0);
				float3 c = lerp(body, cielo(r, water_roughness * 8.0) * _EntornoAmbiente, fr) + sun * water_glint(n, l, v);
				float foam = water_foam(p, flow, depth, crest, time, dist);
				c = lerp(c, foam_color * (sunlit * 0.8 + amb), foam) + glow_color * glow_strength * (foam * 0.7 + luma(caus) * 0.35 * luma(trans) + glow_base);
				return float4(c, lerp(lerp(opac, 1.0, fr), 1.0, foam));
			}
			ENDCG
		}
	}
}
