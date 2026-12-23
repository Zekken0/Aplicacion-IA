using UnityEditor;
using UnityEngine;

/// Menú "Entorno > Montar escena": crea los materiales y coloca cielo, sol, terreno y agua.
public class MontarEntorno : AssetPostprocessor
{
    const string Raiz = "Assets/Entorno/";

    // El mapa de corriente son datos, no una foto: sin sRGB ni compresión
    void OnPreprocessTexture()
    {
        var t = (TextureImporter)assetImporter;
        if (assetPath == Raiz + "agua_corriente.png")
        {
            t.sRGBTexture = false;
            t.mipmapEnabled = false;
            t.alphaIsTransparency = false;
            t.wrapMode = TextureWrapMode.Clamp;
            t.textureCompression = TextureImporterCompression.Uncompressed;
        }
        else if (assetPath == Raiz + "cielo_panorama.hdr")
        {
            t.wrapModeU = TextureWrapMode.Repeat;
            t.wrapModeV = TextureWrapMode.Clamp;
        }
    }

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

    static GameObject Colocar(string obj, Material mat)
    {
        var go = Object.Instantiate(AssetDatabase.LoadAssetAtPath<GameObject>(Raiz + obj + ".obj"));
        go.name = obj;
        foreach (var r in go.GetComponentsInChildren<MeshRenderer>()) r.sharedMaterial = mat;
        Undo.RegisterCreatedObjectUndo(go, "Montar entorno");
        return go;
    }

    [MenuItem("Entorno/Montar escena")]
    static void Montar()
    {
        RenderSettings.skybox = Crear("Cielo");
        Crear("Superficie");

        var luz = RenderSettings.sun;
        if (luz == null)
        {
            luz = new GameObject("Sol").AddComponent<Light>();
            luz.type = LightType.Directional;
            RenderSettings.sun = luz;
        }
        luz.transform.rotation = Quaternion.LookRotation(new Vector3(@LIGHT_FORWARD@));
        luz.color = new Color(@LIGHT_COLOR@);
        luz.intensity = @LIGHT_ENERGY@f;
        luz.shadows = LightShadows.Soft;
        var sol = luz.GetComponent<SolEntorno>();
        if (sol == null) sol = luz.gameObject.AddComponent<SolEntorno>();
        sol.cielo = AssetDatabase.LoadAssetAtPath<Texture2D>(Raiz + "cielo_panorama.hdr");
        sol.ambiente = @AMBIENT@f;

        var corriente = AssetDatabase.LoadAssetAtPath<Texture2D>(Raiz + "agua_corriente.png");
        var agua = Crear("Agua");
        agua.SetTexture("_Corriente", corriente);
        var terreno = Crear("Terreno");
        terreno.SetTexture("_Corriente", corriente);
        Colocar("agua", agua);
        foreach (var f in Colocar("terreno", terreno).GetComponentsInChildren<MeshFilter>())
            f.gameObject.AddComponent<MeshCollider>();
        AssetDatabase.SaveAssets();
    }
}
