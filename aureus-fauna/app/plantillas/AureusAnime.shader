// Creado por Aureus Fauna: color plano con sombra en dos tonos. Sirve en URP y en el render integrado.
Shader "Aureus Fauna/Anime"
{
    Properties
    {
        _MainTex ("Color", 2D) = "white" {}
        _Color ("Tinte", Color) = (1, 1, 1, 1)
        _Sombra ("Color de la sombra", Color) = (0.55, 0.52, 0.70, 1)
        _Corte ("Recorte", Range(0, 1)) = 0.5
        _Plano ("Sin luz", Float) = 0
        _Aparicion ("Aparicion", Range(0, 1)) = 1
        _Tono ("Tono de cada animal", Color) = (1, 1, 1, 1)
        [Enum(UnityEngine.Rendering.CullMode)] _Cara ("Cara oculta", Float) = 2
    }

    SubShader
    {
        PackageRequirements { "com.unity.render-pipelines.universal" }
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "TransparentCutout" "Queue" = "AlphaTest" }
        Cull [_Cara]

        Pass
        {
            Tags { "LightMode" = "UniversalForward" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            TEXTURE2D(_MainTex); SAMPLER(sampler_MainTex);
            CBUFFER_START(UnityPerMaterial)
                float4 _MainTex_ST; half4 _Color; half4 _Tono; half4 _Sombra; half _Corte; half _Plano; half _Aparicion; half _Cara;
            CBUFFER_END

            struct Entrada { float4 pos : POSITION; float3 normal : NORMAL; float2 uv : TEXCOORD0; half4 color : COLOR; };
            struct Paso { float4 pos : SV_POSITION; float2 uv : TEXCOORD0; float3 normal : TEXCOORD1; half4 color : COLOR; };

            Paso vert(Entrada i)
            {
                Paso o;
                o.pos = TransformObjectToHClip(i.pos.xyz);
                o.normal = TransformObjectToWorldNormal(i.normal);
                o.uv = TRANSFORM_TEX(i.uv, _MainTex);
                o.color = i.color;
                return o;
            }

            // Trama de puntos: se ven mas o menos segun _Aparicion.
            float trama(float2 p)
            {
                uint2 q = uint2(p) & 3u; uint a = q.x ^ q.y;
                return (((a & 1u) << 3) | ((q.y & 1u) << 2) | (a & 2u) | (q.y >> 1)) / 16.0 + 0.03;
            }

            half4 frag(Paso i) : SV_Target
            {
                half4 c = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, i.uv) * _Color * _Tono * i.color;
                clip(min(c.a - _Corte, _Aparicion - trama(i.pos.xy)));
                Light luz = GetMainLight();
                half t = step(0, dot(normalize(i.normal), luz.direction));
                c.rgb *= lerp(lerp(_Sombra.rgb, half3(1, 1, 1), t) * max(luz.color, 0.15), half3(1, 1, 1), _Plano);
                return half4(c.rgb, 1);
            }
            ENDHLSL
        }
    }

    SubShader
    {
        Tags { "RenderType" = "TransparentCutout" "Queue" = "AlphaTest" }
        Cull [_Cara]

        Pass
        {
            Tags { "LightMode" = "ForwardBase" }
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            #include "Lighting.cginc"

            sampler2D _MainTex; float4 _MainTex_ST; fixed4 _Color; fixed4 _Tono; fixed4 _Sombra; fixed _Corte; fixed _Plano; float _Aparicion;

            struct Entrada { float4 pos : POSITION; float3 normal : NORMAL; float2 uv : TEXCOORD0; fixed4 color : COLOR; };
            struct Paso { float4 pos : SV_POSITION; float2 uv : TEXCOORD0; float3 normal : TEXCOORD1; fixed4 color : COLOR; };

            Paso vert(Entrada i)
            {
                Paso o;
                o.pos = UnityObjectToClipPos(i.pos);
                o.normal = UnityObjectToWorldNormal(i.normal);
                o.uv = TRANSFORM_TEX(i.uv, _MainTex);
                o.color = i.color;
                return o;
            }

            // Trama de puntos: se ven mas o menos segun _Aparicion.
            float trama(float2 p)
            {
                uint2 q = uint2(p) & 3u; uint a = q.x ^ q.y;
                return (((a & 1u) << 3) | ((q.y & 1u) << 2) | (a & 2u) | (q.y >> 1)) / 16.0 + 0.03;
            }

            fixed4 frag(Paso i) : SV_Target
            {
                fixed4 c = tex2D(_MainTex, i.uv) * _Color * _Tono * i.color;
                clip(min(c.a - _Corte, _Aparicion - trama(i.pos.xy)));
                fixed t = step(0, dot(normalize(i.normal), _WorldSpaceLightPos0.xyz));
                c.rgb *= lerp(lerp(_Sombra.rgb, fixed3(1, 1, 1), t) * max(_LightColor0.rgb, 0.15), fixed3(1, 1, 1), _Plano);
                return fixed4(c.rgb, 1);
            }
            ENDCG
        }
    }
    Fallback "Transparent/Cutout/VertexLit"
}
