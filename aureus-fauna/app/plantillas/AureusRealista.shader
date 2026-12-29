// Creado por Aureus Fauna: material realista que puede aparecer poco a poco. Sirve en URP y en el render integrado.
Shader "Aureus Fauna/Realista"
{
    Properties
    {
        _MainTex ("Color", 2D) = "white" {}
        _Color ("Tinte", Color) = (1, 1, 1, 1)
        [Normal] _Relieve ("Relieve", 2D) = "bump" {}
        _Rugosidad ("Rugosidad", Range(0, 1)) = 0.85
        _Metal ("Metal", Range(0, 1)) = 0
        _Corte ("Recorte", Range(0, 1)) = 0.5
        _Aparicion ("Aparicion", Range(0, 1)) = 1
        _Tono ("Tono de cada animal", Color) = (1, 1, 1, 1)
    }

    SubShader
    {
        PackageRequirements { "com.unity.render-pipelines.universal" }
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "TransparentCutout" "Queue" = "AlphaTest" }
        Cull Off

        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

        TEXTURE2D(_MainTex); SAMPLER(sampler_MainTex);
        TEXTURE2D(_Relieve); SAMPLER(sampler_Relieve);
        CBUFFER_START(UnityPerMaterial)
            float4 _MainTex_ST; half4 _Color; half4 _Tono; half _Rugosidad; half _Metal; half _Corte; half _Aparicion;
        CBUFFER_END

        struct Entrada { float4 pos : POSITION; float3 normal : NORMAL; float4 tangente : TANGENT; float2 uv : TEXCOORD0; half4 color : COLOR; };
        struct Paso { float4 pos : SV_POSITION; float2 uv : TEXCOORD0; float3 normal : TEXCOORD1; float4 tangente : TEXCOORD2; float3 mundo : TEXCOORD3; half4 color : COLOR; };

        // Trama de puntos: se ven mas o menos segun _Aparicion.
        float trama(float2 p)
        {
            uint2 q = uint2(p) & 3u; uint a = q.x ^ q.y;
            return (((a & 1u) << 3) | ((q.y & 1u) << 2) | (a & 2u) | (q.y >> 1)) / 16.0 + 0.03;
        }

        Paso vert(Entrada i)
        {
            Paso o;
            o.mundo = TransformObjectToWorld(i.pos.xyz);
            o.pos = TransformWorldToHClip(o.mundo);
            o.normal = TransformObjectToWorldNormal(i.normal);
            o.tangente = float4(TransformObjectToWorldDir(i.tangente.xyz), i.tangente.w * GetOddNegativeScale());
            o.uv = TRANSFORM_TEX(i.uv, _MainTex);
            o.color = i.color;
            return o;
        }

        half4 colorBase(Paso i)
        {
            half4 c = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, i.uv) * _Color * _Tono * i.color;
            clip(min(c.a - _Corte, _Aparicion - trama(i.pos.xy)));
            return c;
        }
        ENDHLSL

        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile _ _ADDITIONAL_LIGHTS_VERTEX _ADDITIONAL_LIGHTS
            #pragma multi_compile_fragment _ _SHADOWS_SOFT

            half4 frag(Paso i, bool frente : SV_IsFrontFace) : SV_Target
            {
                half4 c = colorBase(i);
                float3 n = normalize(i.normal) * (frente ? 1 : -1);
                float3 t = i.tangente.xyz;
                if (dot(t, t) > 0.01)
                {
                    half3 r = UnpackNormal(SAMPLE_TEXTURE2D(_Relieve, sampler_Relieve, i.uv));
                    n = normalize(r.x * normalize(t) + r.y * cross(n, normalize(t)) * i.tangente.w + r.z * n);
                }
                InputData e = (InputData)0;
                e.positionWS = i.mundo;
                e.normalWS = n;
                e.viewDirectionWS = SafeNormalize(GetCameraPositionWS() - i.mundo);
                e.shadowCoord = TransformWorldToShadowCoord(i.mundo);
                e.bakedGI = SampleSH(n);
                e.normalizedScreenSpaceUV = GetNormalizedScreenSpaceUV(i.pos);
                e.shadowMask = half4(1, 1, 1, 1);
                SurfaceData s = (SurfaceData)0;
                s.albedo = c.rgb;
                s.metallic = _Metal;
                s.smoothness = 1 - _Rugosidad;
                s.normalTS = half3(0, 0, 1);
                s.occlusion = 1;
                s.alpha = 1;
                half4 f = UniversalFragmentPBR(e, s);
                f.rgb = MixFog(f.rgb, ComputeFogFactor(TransformWorldToHClip(i.mundo).z));
                return half4(f.rgb, 1);
            }
            ENDHLSL
        }

        Pass
        {
            Tags { "LightMode" = "ShadowCaster" }
            ColorMask 0
            HLSLPROGRAM
            #pragma vertex vertSombra
            #pragma fragment frag
            float3 _LightDirection;

            Paso vertSombra(Entrada i)
            {
                Paso o = vert(i);
                o.pos = TransformWorldToHClip(ApplyShadowBias(o.mundo, o.normal, _LightDirection));
                #if UNITY_REVERSED_Z
                o.pos.z = min(o.pos.z, o.pos.w * UNITY_NEAR_CLIP_VALUE);
                #else
                o.pos.z = max(o.pos.z, o.pos.w * UNITY_NEAR_CLIP_VALUE);
                #endif
                return o;
            }

            half4 frag(Paso i) : SV_Target { colorBase(i); return 0; }
            ENDHLSL
        }

        Pass
        {
            Tags { "LightMode" = "DepthOnly" }
            ColorMask 0
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            half4 frag(Paso i) : SV_Target { colorBase(i); return 0; }
            ENDHLSL
        }

        Pass
        {
            Tags { "LightMode" = "DepthNormals" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            half4 frag(Paso i, bool frente : SV_IsFrontFace) : SV_Target { colorBase(i); return half4(normalize(i.normal) * (frente ? 1 : -1), 0); }
            ENDHLSL
        }
    }

    SubShader
    {
        Tags { "RenderType" = "TransparentCutout" "Queue" = "AlphaTest" }
        Cull Off

        CGPROGRAM
        #pragma surface surf Standard fullforwardshadows addshadow
        #pragma target 3.0

        sampler2D _MainTex; sampler2D _Relieve;
        fixed4 _Color; fixed4 _Tono; half _Rugosidad; half _Metal; half _Corte; float _Aparicion;

        struct Input { float2 uv_MainTex; float4 color : COLOR; float4 screenPos; float frente : VFACE; };

        float trama(float2 p)
        {
            uint2 q = uint2(p) & 3u; uint a = q.x ^ q.y;
            return (((a & 1u) << 3) | ((q.y & 1u) << 2) | (a & 2u) | (q.y >> 1)) / 16.0 + 0.03;
        }

        void surf(Input i, inout SurfaceOutputStandard o)
        {
            fixed4 c = tex2D(_MainTex, i.uv_MainTex) * _Color * _Tono * i.color;
            float2 p = i.screenPos.xy / max(i.screenPos.w, 0.0001) * _ScreenParams.xy;
            clip(min(c.a - _Corte, _Aparicion - trama(p)));
            o.Albedo = c.rgb;
            o.Normal = UnpackNormal(tex2D(_Relieve, i.uv_MainTex));
            o.Normal.z *= i.frente > 0 ? 1 : -1;
            o.Metallic = _Metal;
            o.Smoothness = 1 - _Rugosidad;
            o.Alpha = 1;
        }
        ENDCG
    }
    Fallback "Transparent/Cutout/VertexLit"
}
