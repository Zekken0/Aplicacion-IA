Shader "Entorno/Cielo" {
	Properties {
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
@CODE@
			struct v2f { float4 pos : SV_POSITION; float3 dir : TEXCOORD0; };
			v2f vert(appdata_base v) { v2f o; o.pos = UnityObjectToClipPos(v.vertex); o.dir = v.vertex.xyz; return o; }
			float4 frag(v2f i) : SV_Target {
				// Unity usa el eje X al revés que Entorno Studio
				float3 dir = normalize(float3(-i.dir.x, i.dir.y, i.dir.z));
				float3 sun = dir_from_angles(sun_elevation, sun_azimuth);
				float4 c = sky_clouds(dir, sun, _Time.y, hash21(i.pos.xy), (int)cloud_steps);
				return float4((sky_background(dir, sun, _Time.y) + sky_discs(dir, sun)) * (1.0 - c.a) + c.rgb, 1.0);
			}
			ENDCG
		}
	}
}
