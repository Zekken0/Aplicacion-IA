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
    [Serializable] class Pasto { public bool activo; public float porMetro, escala; public string modelo; public Mat[] materiales; }
    [Serializable] class Agua { public bool activa; public float nivel; }
    [Serializable] class Ciclo { public bool activo; public float segundos, cambio; public int inicial; public CicloAmbiente.Momento[] momentos; }
    [Serializable] class Mat { public string nombre, textura, color; public float recorte, opacidad; public bool dosCaras; }
    [Serializable] class Recurso { public string nombre, tipo, modelo, prefab; public bool colision; public Mat[] materiales; public CicloAmbiente.Propiedad[] agua; }
    [Serializable] class Objeto { public int recurso; public string nombre; public bool sembrado; public float[] p, q, s; }
    [Serializable] class Mapa
    {
        public string nombre; public float tamano, minimo, rango, limite; public int resolucion;
        public Capa[] capas; public Pasto pasto; public CicloAmbiente.Momento luz; public Agua agua; public Ciclo ciclo;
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
        MontarEntorno(mapa, raiz.transform);
        ColocarObjetos(mapa, dir, gen, raiz.transform);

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
            // Una pieza de césped del Generador de árboles, repartida por el propio terreno.
            var pieza = (GameObject)PrefabUtility.InstantiatePrefab(AssetDatabase.LoadAssetAtPath<GameObject>(dir + "/" + m.pasto.modelo));
            PonerMateriales(pieza, CrearMateriales(m.pasto.materiales, dir, gen));
            var prefab = PrefabUtility.SaveAsPrefabAsset(pieza, gen + "/pasto.prefab");
            UnityEngine.Object.DestroyImmediate(pieza);
            datos.SetDetailResolution(a, 32);
#if UNITY_2022_2_OR_NEWER
            datos.SetDetailScatterMode(DetailScatterMode.InstanceCountMode);
#endif
            datos.detailPrototypes = new[] { new DetailPrototype {
                prototype = prefab, usePrototypeMesh = true, useInstancing = true, renderMode = DetailRenderMode.VertexLit, healthyColor = Color.white, dryColor = Color.white,
                minHeight = m.pasto.escala * 0.8f, maxHeight = m.pasto.escala * 1.2f, minWidth = m.pasto.escala * 0.8f, maxWidth = m.pasto.escala * 1.2f } };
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

    // Cielo, sol y agua de Entorno Studio, con su propio menú.
    static void MontarEntorno(Mapa m, Transform raiz)
    {
        var sol = new GameObject("Sol").AddComponent<Light>();
        sol.type = LightType.Directional;
        sol.shadows = LightShadows.Soft;
        sol.transform.SetParent(raiz, false);
        RenderSettings.sun = sol;
        // Se rehacen para que tomen los valores de este mapa.
        AssetDatabase.DeleteAsset("Assets/Entorno/Agua.mat");
        AssetDatabase.DeleteAsset("Assets/Entorno/Cielo.mat");
        if (!EditorApplication.ExecuteMenuItem("Entorno/Montar escena"))
            Debug.LogWarning("TerraForja: falta la carpeta Assets/Entorno. Cópiala, espera a que importe y vuelve a importar el mapa.");
        sol.color = Hex(m.luz.color);
        sol.intensity = m.luz.intensidad;
        sol.transform.rotation = Quaternion.LookRotation(-V(m.luz.direccion));
        RenderSettings.fog = m.luz.niebla > 0;
        RenderSettings.fogMode = FogMode.ExponentialSquared;
        RenderSettings.fogDensity = m.luz.niebla;
        RenderSettings.fogColor = Hex(m.luz.colorNiebla);

        var agua = GameObject.Find("Agua");
        if (agua != null)
        {
            if (m.agua.activa)
            {
                agua.transform.SetParent(raiz, false);
                agua.transform.localPosition = new Vector3(0, m.agua.nivel, 0);
                agua.transform.localScale = new Vector3(m.tamano / 20f, 1, m.tamano / 20f);
            }
            else UnityEngine.Object.DestroyImmediate(agua);
        }
        if (!m.ciclo.activo) return;
        var ciclo = new GameObject("CicloAmbiente").AddComponent<CicloAmbiente>();
        ciclo.transform.SetParent(raiz, false);
        ciclo.sol = sol;
        ciclo.segundos = m.ciclo.segundos;
        ciclo.cambio = m.ciclo.cambio;
        ciclo.inicial = m.ciclo.inicial;
        ciclo.momentos = m.ciclo.momentos;
    }

    static void PonerMateriales(GameObject go, Dictionary<string, Material> mats)
    {
        foreach (var rend in go.GetComponentsInChildren<Renderer>())
        {
            var a = rend.sharedMaterials;
            for (int k = 0; k < a.Length; k++) { Material n; if (a[k] != null && mats.TryGetValue(a[k].name, out n)) a[k] = n; }
            rend.sharedMaterials = a;
        }
    }

    // El OBJ no guarda recortes ni doble cara: las hojas saldrían como rectángulos opacos.
    static Dictionary<string, Material> CrearMateriales(Mat[] datos, string dir, string gen)
    {
        var lista = new Dictionary<string, Material>();
        var lit = Shader.Find("Universal Render Pipeline/Lit");
        bool urp = GraphicsSettings.currentRenderPipeline != null && lit != null;
        foreach (var d in datos)
        {
            var mat = new Material(urp ? lit : Shader.Find("Standard")) { name = d.nombre };
            Color c = Hex(d.color);
            c.a = d.opacidad;
            mat.color = c;
            mat.SetFloat(urp ? "_Smoothness" : "_Glossiness", 0.1f);
            if (d.textura != "") mat.mainTexture = AssetDatabase.LoadAssetAtPath<Texture2D>(dir + "/" + d.textura);
            if (urp && d.dosCaras) mat.SetFloat("_Cull", 0);
            if (d.recorte > 0)
            {
                if (urp) mat.SetFloat("_AlphaClip", 1); else mat.SetFloat("_Mode", 1);
                mat.SetFloat("_Cutoff", d.recorte);
                mat.EnableKeyword("_ALPHATEST_ON");
                mat.SetOverrideTag("RenderType", "TransparentCutout");
                mat.renderQueue = (int)RenderQueue.AlphaTest;
            }
            else if (d.opacidad < 1) Transparente(mat, urp);
            mat.enableInstancing = true;
            AssetDatabase.DeleteAsset(gen + "/" + d.nombre + ".mat");
            AssetDatabase.CreateAsset(mat, gen + "/" + d.nombre + ".mat");
            lista[d.nombre] = mat;
        }
        return lista;
    }

    static void Transparente(Material mat, bool urp)
    {
        if (urp) { mat.SetFloat("_Surface", 1); mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT"); }
        else { mat.SetFloat("_Mode", 3); mat.EnableKeyword("_ALPHAPREMULTIPLY_ON"); }
        mat.SetOverrideTag("RenderType", "Transparent");
        mat.SetInt("_SrcBlend", (int)(urp ? BlendMode.SrcAlpha : BlendMode.One));
        mat.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
        mat.SetInt("_ZWrite", 0);
        mat.renderQueue = (int)RenderQueue.Transparent;
    }

    static void ColocarObjetos(Mapa m, string dir, string gen, Transform raiz)
    {
        var objetos = Hijo(raiz, "Objetos");
        var vegetacion = Hijo(raiz, "Vegetacion");
        var horizonte = Hijo(raiz, "Horizonte");
        if (m.limite > 0)
        {
            var limites = Hijo(raiz, "Limites");
            for (int k = 0; k < 4; k++)
            {
                var pared = limites.gameObject.AddComponent<BoxCollider>();
                float lado = k < 2 ? -1 : 1;
                bool enX = k % 2 == 0;
                pared.center = enX ? new Vector3(lado * (m.limite + 1), 0, 0) : new Vector3(0, 0, lado * (m.limite + 1));
                pared.size = enX ? new Vector3(2, 6000, m.tamano + 4) : new Vector3(m.tamano + 4, 6000, 2);
            }
        }
        var aguaMat = AssetDatabase.LoadAssetAtPath<Material>("Assets/Entorno/Agua.mat");
        var modelos = new Dictionary<int, GameObject>();
        var materiales = new Dictionary<int, Dictionary<string, Material>>();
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
                    if (modelo != null && AssetDatabase.GetAssetPath(modelo) != r.prefab && r.materiales != null) materiales[o.recurso] = CrearMateriales(r.materiales, dir, gen);
                }
                if (modelo == null) continue;
                propio = AssetDatabase.GetAssetPath(modelo) == r.prefab;
                go = (GameObject)PrefabUtility.InstantiatePrefab(modelo);
            }
            Dictionary<string, Material> mats;
            if (materiales.TryGetValue(o.recurso, out mats)) PonerMateriales(go, mats);
            if (r.tipo == "water" && aguaMat != null)
            {
                // Cada zona, lago o río tiene su propia copia del material.
                var propia = new Material(aguaMat);
                if (r.agua != null) foreach (var x in r.agua)
                    if (!propia.HasProperty(x.nombre)) continue;
                    else if (x.color) propia.SetColor(x.nombre, new Color(x.v[0], x.v[1], x.v[2], 1));
                    else propia.SetFloat(x.nombre, x.v[0]);
                AssetDatabase.CreateAsset(propia, gen + "/Agua_" + o.recurso + ".mat");
                foreach (var rend in go.GetComponentsInChildren<Renderer>()) rend.sharedMaterial = propia;
            }
            go.name = o.nombre;
            Vector3 escala = go.transform.localScale;
            go.transform.SetParent(r.tipo == "horizonte" ? horizonte : o.sembrado ? vegetacion : objetos, false);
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
