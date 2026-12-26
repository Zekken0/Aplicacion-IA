// Generado por TerraForja. Menú: TerraForja > Importar mapa...
using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

public static class TerraForjaImporter
{
    [Serializable] class Capa { public string nombre, textura; public float escala; }
    [Serializable] class Pasto { public bool activo; public float porMetro, altura; public string @base, punta; }
    [Serializable] class Sol { public float[] direccion; public string color; public float intensidad; }
    [Serializable] class Niebla { public float densidad; public string color; }
    [Serializable] class Agua { public bool activa; public float nivel, opacidad; public string color; }
    [Serializable] class Recurso { public string nombre, tipo, modelo, prefab; public bool colision; }
    [Serializable] class Objeto { public int recurso; public string nombre; public bool sembrado; public float[] p, q, s; }
    [Serializable] class Mapa
    {
        public string nombre; public float tamano, minimo, rango; public int resolucion;
        public Capa[] capas; public Pasto pasto; public Sol sol; public Niebla niebla; public Agua agua;
        public Recurso[] recursos; public Objeto[] objetos;
    }

    [MenuItem("TerraForja/Importar mapa...")]
    static void Elegir()
    {
        string archivo = EditorUtility.OpenFilePanel("Elige mapa.json", Application.dataPath + "/TerraForja", "json");
        if (string.IsNullOrEmpty(archivo)) return;
        archivo = archivo.Replace('\\', '/');
        if (!archivo.StartsWith(Application.dataPath)) { EditorUtility.DisplayDialog("TerraForja", "El mapa debe estar dentro de la carpeta Assets del proyecto.", "Entendido"); return; }
        try { Importar("Assets" + archivo.Substring(Application.dataPath.Length)); }
        finally { EditorUtility.ClearProgressBar(); }
    }

    public static GameObject Importar(string rutaJson)
    {
        string dir = Path.GetDirectoryName(rutaJson).Replace('\\', '/');
        var mapa = JsonUtility.FromJson<Mapa>(File.ReadAllText(rutaJson));
        EditorUtility.DisplayProgressBar("TerraForja", "Creando el terreno...", 0.1f);
        string gen = dir + "/generado";
        if (!AssetDatabase.IsValidFolder(gen)) AssetDatabase.CreateFolder(dir, "generado");

        var raiz = new GameObject(mapa.nombre);
        Undo.RegisterCreatedObjectUndo(raiz, "Importar mapa de TerraForja");
        CrearTerreno(mapa, dir, gen, raiz.transform);
        CrearAmbiente(mapa, gen, raiz.transform);
        ColocarObjetos(mapa, dir, raiz.transform);

        AssetDatabase.SaveAssets();
        EditorSceneManager.MarkSceneDirty(raiz.scene);
        Selection.activeGameObject = raiz;
        Debug.Log("TerraForja: mapa \"" + mapa.nombre + "\" importado con " + mapa.objetos.Length + " objetos.");
        return raiz;
    }

    static void CrearTerreno(Mapa m, string dir, string gen, Transform raiz)
    {
        int n = m.resolucion, a = n - 1;
        var datos = new TerrainData { heightmapResolution = n };
        datos.size = new Vector3(m.tamano, m.rango, m.tamano);
        byte[] raw = File.ReadAllBytes(dir + "/datos/alturas.bytes");
        var h = new float[n, n];
        for (int z = 0, o = 0; z < n; z++) for (int x = 0; x < n; x++, o += 2) h[z, x] = (raw[o] | raw[o + 1] << 8) / 65535f;
        datos.SetHeights(0, 0, h);

        string ruta = gen + "/terreno.asset";
        AssetDatabase.DeleteAsset(ruta);
        AssetDatabase.CreateAsset(datos, ruta);

        var capas = new TerrainLayer[m.capas.Length];
        for (int i = 0; i < capas.Length; i++)
        {
            capas[i] = new TerrainLayer { diffuseTexture = AssetDatabase.LoadAssetAtPath<Texture2D>(dir + "/" + m.capas[i].textura), tileSize = Vector2.one * m.capas[i].escala };
            string rc = gen + "/capa_" + i + ".terrainlayer";
            AssetDatabase.DeleteAsset(rc);
            AssetDatabase.CreateAsset(capas[i], rc);
        }
        datos.terrainLayers = capas;
        datos.alphamapResolution = a;
        byte[] pesos = File.ReadAllBytes(dir + "/datos/pesos.bytes");
        var w = new float[a, a, capas.Length];
        for (int z = 0, o = 0; z < a; z++) for (int x = 0; x < a; x++, o += 8) for (int c = 0; c < capas.Length; c++) w[z, x, c] = pesos[o + c] / 255f;
        datos.SetAlphamaps(0, 0, w);

        if (m.pasto.activo)
        {
            string rt = dir + "/texturas/pasto_brizna.png";
            datos.SetDetailResolution(a, 32);
#if UNITY_2022_2_OR_NEWER
            datos.SetDetailScatterMode(DetailScatterMode.InstanceCountMode);
#endif
            datos.detailPrototypes = new[] { new DetailPrototype {
                prototypeTexture = AssetDatabase.LoadAssetAtPath<Texture2D>(rt), renderMode = DetailRenderMode.GrassBillboard, usePrototypeMesh = false,
                healthyColor = Color.Lerp(Hex(m.pasto.@base), Hex(m.pasto.punta), 0.7f), dryColor = Hex(m.pasto.@base),
                minHeight = m.pasto.altura * 0.65f, maxHeight = m.pasto.altura * 1.35f, minWidth = m.pasto.altura * 0.8f, maxWidth = m.pasto.altura * 1.4f } };
            byte[] pasto = File.ReadAllBytes(dir + "/datos/pasto.bytes");
            float celda = m.tamano / a, porCelda = m.pasto.porMetro * celda * celda;
            var d = new int[a, a];
            var azar = new System.Random(1);
            for (int z = 0; z < a; z++) for (int x = 0; x < a; x++) d[z, x] = Mathf.Min(16, (int)(pasto[z * a + x] / 255f * porCelda + azar.NextDouble()));
            for (int z = 0; z < a; z++) for (int x = 0; x < a; x++) if (pasto[z * a + x] == 0) d[z, x] = 0;
            datos.SetDetailLayer(0, 0, 0, d);
        }

        var go = Terrain.CreateTerrainGameObject(datos);
        go.name = "Terreno";
        go.transform.SetParent(raiz, false);
        go.transform.localPosition = new Vector3(-m.tamano / 2f, m.minimo, -m.tamano / 2f);
        var rp = GraphicsSettings.currentRenderPipeline;
        if (rp != null && rp.defaultTerrainMaterial != null) go.GetComponent<Terrain>().materialTemplate = rp.defaultTerrainMaterial;
    }

    static void CrearAmbiente(Mapa m, string gen, Transform raiz)
    {
        var sol = new GameObject("Sol").AddComponent<Light>();
        sol.type = LightType.Directional;
        sol.color = Hex(m.sol.color);
        sol.intensity = m.sol.intensidad;
        sol.shadows = LightShadows.Soft;
        sol.transform.SetParent(raiz, false);
        sol.transform.rotation = Quaternion.LookRotation(-V(m.sol.direccion));

        RenderSettings.fog = m.niebla.densidad > 0;
        RenderSettings.fogMode = FogMode.ExponentialSquared;
        RenderSettings.fogDensity = m.niebla.densidad;
        RenderSettings.fogColor = Hex(m.niebla.color);

        if (!m.agua.activa) return;
        var agua = GameObject.CreatePrimitive(PrimitiveType.Plane);
        agua.name = "Agua";
        UnityEngine.Object.DestroyImmediate(agua.GetComponent<Collider>());
        agua.transform.SetParent(raiz, false);
        agua.transform.localPosition = new Vector3(0, m.agua.nivel, 0);
        agua.transform.localScale = new Vector3(m.tamano, 1, m.tamano);
        Color c = Hex(m.agua.color);
        c.a = m.agua.opacidad;
        var urp = Shader.Find("Universal Render Pipeline/Lit");
        bool usaUrp = GraphicsSettings.currentRenderPipeline != null && urp != null;
        var mat = new Material(usaUrp ? urp : Shader.Find("Standard"));
        mat.color = c;
        if (usaUrp) { mat.SetFloat("_Surface", 1); mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT"); mat.SetFloat("_Smoothness", 0.92f); }
        else { mat.SetFloat("_Mode", 3); mat.EnableKeyword("_ALPHAPREMULTIPLY_ON"); mat.SetFloat("_Glossiness", 0.92f); }
        mat.SetOverrideTag("RenderType", "Transparent");
        mat.SetInt("_SrcBlend", (int)(usaUrp ? BlendMode.SrcAlpha : BlendMode.One));
        mat.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
        mat.SetInt("_ZWrite", 0);
        mat.renderQueue = (int)RenderQueue.Transparent;
        AssetDatabase.DeleteAsset(gen + "/agua.mat");
        AssetDatabase.CreateAsset(mat, gen + "/agua.mat");
        agua.GetComponent<Renderer>().sharedMaterial = mat;
    }

    static void ColocarObjetos(Mapa m, string dir, Transform raiz)
    {
        var objetos = Hijo(raiz, "Objetos");
        var vegetacion = Hijo(raiz, "Vegetacion");
        var modelos = new Dictionary<int, GameObject>();
        for (int i = 0; i < m.objetos.Length; i++)
        {
            if (i % 200 == 0) EditorUtility.DisplayProgressBar("TerraForja", "Colocando objetos...", 0.3f + 0.7f * i / m.objetos.Length);
            var o = m.objetos[i];
            var r = m.recursos[o.recurso];
            GameObject go;
            bool propio = false;
            if (r.tipo == "marker") go = new GameObject();
            else if (r.tipo == "light")
            {
                go = new GameObject();
                var l = go.AddComponent<Light>();
                l.type = LightType.Point; l.range = 18; l.intensity = 2; l.color = new Color(1f, 0.85f, 0.63f);
            }
            else
            {
                GameObject modelo;
                if (!modelos.TryGetValue(o.recurso, out modelo))
                {
                    if (!string.IsNullOrEmpty(r.prefab)) modelo = AssetDatabase.LoadAssetAtPath<GameObject>(r.prefab);
                    if (modelo == null) modelo = AssetDatabase.LoadAssetAtPath<GameObject>(dir + "/" + r.modelo);
                    if (modelo == null) Debug.LogWarning("TerraForja: no se pudo cargar " + r.nombre);
                    modelos[o.recurso] = modelo;
                }
                if (modelo == null) continue;
                propio = AssetDatabase.GetAssetPath(modelo) == r.prefab;
                go = (GameObject)PrefabUtility.InstantiatePrefab(modelo);
            }
            go.name = o.nombre;
            Vector3 escala = go.transform.localScale;
            go.transform.SetParent(o.sembrado ? vegetacion : objetos, false);
            go.transform.localPosition = V(o.p);
            go.transform.localRotation = new Quaternion(o.q[0], o.q[1], o.q[2], o.q[3]);
            go.transform.localScale = Vector3.Scale(escala, V(o.s));
            if (r.colision && !propio)
                foreach (var f in go.GetComponentsInChildren<MeshFilter>()) f.gameObject.AddComponent<MeshCollider>().sharedMesh = f.sharedMesh;
            if (o.sembrado) GameObjectUtility.SetStaticEditorFlags(go, StaticEditorFlags.BatchingStatic | StaticEditorFlags.OccludeeStatic);
        }
    }

    static Transform Hijo(Transform padre, string nombre)
    {
        var t = new GameObject(nombre).transform;
        t.SetParent(padre, false);
        return t;
    }
    static Vector3 V(float[] a) { return new Vector3(a[0], a[1], a[2]); }
    static Color Hex(string s) { Color c; return ColorUtility.TryParseHtmlString(s, out c) ? c : Color.white; }
}
