Shader "Entorno/Cielo" {
	Properties {
		_Ruido ("Ruido de nubes", 2D) = "gray" {}
@PROPERTIES@
		cloud_steps ("Calidad de nubes", Range(8, 96)) = @STEPS@
	}
	SubShader {
		Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
		Cull Off ZWrite Off
		Pass {
			CGPROGRAM
			#pragma vertex vert
			#pragma fragment frag
			#pragma target 3.5
			#include "UnityCG.cginc"
			#include "Comun.cginc"
@UNIFORMS@
			float cloud_steps;
			sampler2D _Ruido;
			float4 cloud_tap(float2 uv) { return tex2Dlod(_Ruido, float4(uv, 0.0, 0.0)); }
@CODE@
			struct v2f { float4 pos : SV_POSITION; float3 dir : TEXCOORD0; };
			v2f vert(appdata_base v) { v2f o; o.pos = UnityObjectToClipPos(v.vertex); o.dir = v.vertex.xyz; return o; }
			float4 frag(v2f i) : SV_Target {
				// Unity usa el eje X al revés que Entorno Studio
				float3 dir = normalize(float3(-i.dir.x, i.dir.y, i.dir.z));
				dir = sky_pixel_dir(dir);
				float3 sun = dir_from_angles(sun_elevation, sun_azimuth);
				float4 c = sky_clouds(dir, sun, _Time.y, sky_pixel > 0.5 ? 0.5 : dither_at(i.pos.xy), (int)cloud_steps);
				return float4(sky_finish((sky_back(dir, sun, _Time.y) + sky_discs(dir, sun)) * (1.0 - c.a) + c.rgb), 1.0);
			}
			ENDCG
		}
	}
}
