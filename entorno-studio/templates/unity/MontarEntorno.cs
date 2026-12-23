using UnityEditor;
using UnityEngine;

/// Menú "Entorno > Montar escena": crea los materiales y coloca lo que se haya exportado.
public static class MontarEntorno
{
    const string Raiz = "Assets/Entorno/";

    static Material Crear(string nombre)
    {
        var ruta = Raiz + nombre + ".mat";
        var mat = AssetDatabase.LoadAssetAtPath<Material>(ruta);
        if (mat == null)
        {
            mat = new Material(Shader.Find("Entorno/" + nombre));
            AssetDatabase.CreateAsset(mat, ruta);
        }
        return mat;
    }

    static Mesh Plano(float lado, int n)
    {
        var ruta = Raiz + "PlanoAgua.asset";
        var malla = AssetDatabase.LoadAssetAtPath<Mesh>(ruta);
        if (malla != null) return malla;
        var v = new Vector3[(n + 1) * (n + 1)];
        var t = new int[n * n * 6];
        for (int z = 0, i = 0; z <= n; z++)
            for (int x = 0; x <= n; x++, i++)
                v[i] = new Vector3((x / (float)n - 0.5f) * lado, 0, (z / (float)n - 0.5f) * lado);
        for (int z = 0, k = 0; z < n; z++)
            for (int x = 0; x < n; x++)
            {
                int a = z * (n + 1) + x, b = a + n + 1;
                t[k++] = a; t[k++] = b; t[k++] = a + 1;
                t[k++] = a + 1; t[k++] = b; t[k++] = b + 1;
            }
        malla = new Mesh { indexFormat = UnityEngine.Rendering.IndexFormat.UInt32, vertices = v, triangles = t };
        malla.RecalculateNormals();
        malla.bounds = new Bounds(Vector3.zero, new Vector3(lado, 10, lado));
        AssetDatabase.CreateAsset(malla, ruta);
        return malla;
    }

    static void PonerCielo()
    {
        // El ruido de las nubes son datos: sin sRGB, mipmaps ni compresión
        var ruta = Raiz + "ruido_nubes.png";
        var imp = (TextureImporter)AssetImporter.GetAtPath(ruta);
        imp.sRGBTexture = false;
        imp.mipmapEnabled = false;
        imp.wrapMode = TextureWrapMode.Clamp;
        imp.npotScale = TextureImporterNPOTScale.None;
        imp.textureCompression = TextureImporterCompression.Uncompressed;
        imp.SaveAndReimport();
        var cielo = Crear("Cielo");
        cielo.SetTexture("_Ruido", AssetDatabase.LoadAssetAtPath<Texture2D>(ruta));
        RenderSettings.skybox = cielo;
    }

    [MenuItem("Entorno/Montar escena")]
    static void Montar()
    {
        bool hayCielo = Shader.Find("Entorno/Cielo") != null;
        if (hayCielo) PonerCielo();
        if (Shader.Find("Entorno/Superficie") != null) Crear("Superficie");
        var luz = RenderSettings.sun;
        if (luz == null)
        {
            luz = new GameObject("Sol").AddComponent<Light>();
            luz.type = LightType.Directional;
            RenderSettings.sun = luz;
            hayCielo = true;
        }
        // Sin cielo exportado se respeta la luz que ya tenga la escena
        if (hayCielo)
        {
            luz.transform.rotation = Quaternion.LookRotation(new Vector3(@LIGHT_FORWARD@));
            luz.color = new Color(@LIGHT_COLOR@);
            luz.intensity = @LIGHT_ENERGY@f;
            luz.shadows = LightShadows.Soft;
        }
        var sol = luz.GetComponent<SolEntorno>();
        if (sol == null) sol = luz.gameObject.AddComponent<SolEntorno>();
        sol.cielo = AssetDatabase.LoadAssetAtPath<Texture2D>(Raiz + "cielo_panorama.hdr");
        sol.ambiente = @AMBIENT@f;

        if (Shader.Find("Entorno/Agua") == null)
        {
            AssetDatabase.SaveAssets();
            return;
        }
        var agua = new GameObject("Agua", typeof(MeshFilter), typeof(MeshRenderer));
        agua.GetComponent<MeshFilter>().sharedMesh = Plano(60, 200);
        agua.GetComponent<MeshRenderer>().sharedMaterial = Crear("Agua");
        Undo.RegisterCreatedObjectUndo(agua, "Montar entorno");
        AssetDatabase.SaveAssets();
    }
}
