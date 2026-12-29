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
    [Serializable] class Version { public string modelo; public Mat[] materiales; }
    [Serializable] class Recurso { public string nombre, tipo, modelo, prefab, tronco; public bool colision; public Mat[] materiales; public Version[] versiones; public CicloAmbiente.Propiedad[] agua; }
    [Serializable] class Objeto { public int recurso; public string nombre; public bool sembrado; public float[] p, q, s; public Efecto[] detalle; }
    [Serializable] class Zona { public string nombre; public float[] p, q, s; public float transicion; public bool clima; public Efecto[] efectos; }
    [Serializable] class Efecto
    {
        public string nombre, texto; public bool activo; public CicloAmbiente.Propiedad[] valores;
        public float N(string k) { foreach (var p in valores) if (p.nombre == k) return p.v[0]; return 0; }
        public Color C(string k) { foreach (var p in valores) if (p.nombre == k) return new Color(p.v[0], p.v[1], p.v[2]); return Color.white; }
    }
    [Serializable] class Mapa
    {
        public string nombre; public float tamano, minimo, rango, limite; public int resolucion;
        public Capa[] capas; public Pasto pasto; public CicloAmbiente.Momento luz; public Agua agua; public Ciclo ciclo;
        public Efecto[] efectos; public Zona[] zonas; public Recurso[] recursos; public Objeto[] objetos;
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
        AplicarEfectos(mapa, gen, raiz.transform);
        CrearZonas(mapa, gen, raiz.transform);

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

    // ---------- Environment Settings ----------
    static void AplicarEfectos(Mapa m, string gen, Transform raiz)
    {
        if (m.efectos == null) return;
        var e = new Dictionary<string, Efecto>();
        foreach (var x in m.efectos) e[x.nombre] = x;
        var sol = RenderSettings.sun;
        if (sol != null)
        {
            sol.shadows = e["shadows"].activo ? (e["shadows"].N("suavidad") < 0.2f ? LightShadows.Hard : LightShadows.Soft) : LightShadows.None;
            sol.shadowStrength = e["shadows"].N("fuerza");
        }
        if (!e["ambient"].activo) { RenderSettings.ambientMode = AmbientMode.Flat; RenderSettings.ambientLight = Color.black; }
        else if (e["ambient"].C("color") != Color.white)
        {
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = e["ambient"].C("color");
            RenderSettings.ambientEquatorColor = e["ambient"].C("color") * 0.8f;
            RenderSettings.ambientGroundColor = e["ambient"].C("suelo");
        }
        Vector3 aire = Vector3.zero;
        if (e["wind"].activo)
        {
            float a = -e["wind"].N("direccion") * Mathf.Deg2Rad, k = e["wind"].N("fuerza");
            aire = new Vector3(Mathf.Sin(a), 0, -Mathf.Cos(a)) * k;
            var zona = new GameObject("Viento").AddComponent<WindZone>();
            zona.transform.SetParent(raiz, false);
            if (k > 0) zona.transform.rotation = Quaternion.LookRotation(aire);
            zona.windMain = k;
            zona.windTurbulence = e["wind"].N("rachas");
        }
        if (e["rain"].activo) Particulas("Lluvia", e["rain"], raiz, gen, aire * 7 + Vector3.down * 17 * e["rain"].N("velocidad"), 0.03f, new Color(0.81f, 0.87f, 0.91f, 0.45f), new Vector3(60, 1, 60), 17, 2, 14000, true);
        if (e["snow"].activo) Particulas("Nieve", e["snow"], raiz, gen, aire * 3 + Vector3.down * 1.7f * e["snow"].N("velocidad"), 0.07f, Color.white, new Vector3(44, 1, 44), 13, 14, 14000, false);
        if (e["particles"].activo)
        {
            string t = e["particles"].texto;
            float baja = t == "hojas" ? -0.9f : t == "ceniza" ? -0.45f : 0.03f;
            Particulas("Particulas", e["particles"], raiz, gen, (aire * 2.5f + Vector3.up * baja) * e["particles"].N("velocidad"), t == "hojas" ? 0.2f : t == "luciernagas" ? 0.12f : 0.05f, e["particles"].C("color"), new Vector3(40, t == "luciernagas" ? 8 : 18, 40), 0, 10, 2500, false);
        }
        Postproceso(e, gen + "/Efectos.asset", raiz, "Efectos", null, 0);
    }

    static float Valor(Efecto e, string k, float apagado) { return e.activo ? e.N(k) : apagado; }

    static void CrearZonas(Mapa m, string gen, Transform raiz)
    {
        if (m.zonas == null || m.zonas.Length == 0) return;
        var grupo = Hijo(raiz, "Zonas");
        var lista = new List<ZonasAmbiente.Zona>();
        var techos = new List<Collider>();
        for (int i = 0; i < m.zonas.Length; i++)
        {
            var z = m.zonas[i];
            var go = new GameObject(z.nombre);
            go.transform.SetParent(grupo, false);
            go.transform.localPosition = V(z.p);
            go.transform.localRotation = new Quaternion(z.q[0], z.q[1], z.q[2], z.q[3]);
            go.transform.localScale = V(z.s);
            var caja = go.AddComponent<BoxCollider>();
            caja.isTrigger = true;
            if (!z.clima) techos.Add(caja);
            var e = new Dictionary<string, Efecto>();
            foreach (var x in z.efectos) e[x.nombre] = x;
            var r = new ZonasAmbiente.Zona { nombre = z.nombre, caja = go.transform, transicion = z.transicion, conSol = e.ContainsKey("directional"), conLuz = e.ContainsKey("ambient"), conNiebla = e.ContainsKey("fog"), colorNiebla = Color.gray };
            if (r.conSol) r.sol = Valor(e["directional"], "fuerza", 0);
            if (r.conLuz) r.luz = Valor(e["ambient"], "fuerza", 0);
            if (r.conNiebla) { r.niebla = Valor(e["fog"], "cantidad", 0) * 1e-4f; r.colorNiebla = e["fog"].C("color"); }
            lista.Add(r);
            Postproceso(e, gen + "/Zona_" + i + ".asset", grupo, z.nombre + " (imagen)", go, z.transicion);
        }
        var zonas = grupo.gameObject.AddComponent<ZonasAmbiente>();
        zonas.zonas = lista.ToArray();
        zonas.sol = RenderSettings.sun;
        // La lluvia y la nieve desaparecen al entrar en una zona cubierta.
        foreach (var nombre in new[] { "Lluvia", "Nieve" })
        {
            var t = raiz.Find(nombre);
            if (t == null || techos.Count == 0) continue;
            var disparador = t.GetComponent<ParticleSystem>().trigger;
            disparador.enabled = true;
            disparador.inside = ParticleSystemOverlapAction.Kill;
            for (int i = 0; i < techos.Count; i++) disparador.SetCollider(i, techos[i]);
        }
    }

    // Object Environment: luz, material y efecto de un solo objeto.
    static void Detalle(GameObject go, Efecto d, string gen, int id)
    {
        if (d.nombre == "luz")
        {
            var luz = go.GetComponent<Light>();
            if (luz == null)
            {
                var hija = new GameObject("Luz");
                hija.transform.position = go.transform.position + go.transform.up * d.N("altura");
                hija.transform.SetParent(go.transform, true);
                luz = hija.AddComponent<Light>();
            }
            luz.type = LightType.Point;
            luz.color = d.C("color");
            luz.intensity = 2 * d.N("fuerza");
            luz.range = d.N("alcance");
            luz.shadows = d.N("fuerza") >= 0.6f ? LightShadows.Soft : LightShadows.None;
            if (d.N("parpadeo") > 0) luz.gameObject.AddComponent<LuzViva>().parpadeo = d.N("parpadeo");
        }
        else if (d.nombre == "mat")
        {
            int n = 0;
            foreach (var r in go.GetComponentsInChildren<Renderer>())
            {
                var mats = r.sharedMaterials;
                for (int i = 0; i < mats.Length; i++)
                {
                    if (mats[i] == null) continue;
                    var c = new Material(mats[i]);
                    string color = c.HasProperty("_BaseColor") ? "_BaseColor" : "_Color";
                    if (c.HasProperty(color)) c.SetColor(color, c.GetColor(color) * d.C("tinte"));
                    string liso = c.HasProperty("_Smoothness") ? "_Smoothness" : "_Glossiness";
                    if (d.N("rugosidad") >= 0) c.SetFloat(liso, 1 - d.N("rugosidad"));
                    if (d.N("metal") >= 0) c.SetFloat("_Metallic", d.N("metal"));
                    if (d.N("emision") > 0) { c.EnableKeyword("_EMISSION"); c.SetColor("_EmissionColor", d.C("colorEmision") * d.N("emision") * 1.6f); }
                    AssetDatabase.CreateAsset(c, gen + "/Objeto_" + id + "_" + n++ + ".mat");
                    mats[i] = c;
                }
                r.sharedMaterials = mats;
            }
        }
        else if (d.nombre == "efecto")
        {
            string t = d.texto;
            float k = d.N("tamano");
            var hijo = new GameObject("Efecto_" + t);
            hijo.transform.position = go.transform.position + Vector3.up * d.N("altura");
            hijo.transform.SetParent(go.transform, true);
            var ps = hijo.AddComponent<ParticleSystem>();
            var main = ps.main;
            float vida = t == "humo" ? 4.5f : t == "magia" ? 3.3f : t == "chispas" ? 1.4f : 1f;
            main.startLifetime = vida;
            main.startSpeed = k * (t == "humo" ? 0.9f : t == "magia" ? 0.5f : 1.5f);
            main.startSize = k * (t == "humo" ? 1.4f : t == "fuego" ? 0.7f : t == "chispas" ? 0.07f : 0.12f);
            main.startColor = t == "fuego" ? new Color(1, 0.55f, 0.18f, 0.7f) * d.C("color") : new Color(d.C("color").r, d.C("color").g, d.C("color").b, t == "humo" ? 0.25f : 0.9f);
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.prewarm = true;
            var em = ps.emission;
            em.rateOverTime = 35 / vida;
            var forma = ps.shape;
            forma.shapeType = ParticleSystemShapeType.Cone;
            forma.angle = t == "chispas" ? 35 : 8;
            forma.radius = 0.3f * k;
            hijo.transform.rotation = Quaternion.LookRotation(Vector3.up);
            var mat = new Material(MaterialParticulas());
            AssetDatabase.CreateAsset(mat, gen + "/Efecto_" + id + ".mat");
            hijo.GetComponent<ParticleSystemRenderer>().sharedMaterial = mat;
        }
    }

    static Shader MaterialParticulas()
    {
        var sh = Shader.Find("Universal Render Pipeline/Particles/Unlit");
        return sh == null || GraphicsSettings.defaultRenderPipeline == null ? Shader.Find("Sprites/Default") : sh;
    }

    static void Particulas(string nombre, Efecto f, Transform raiz, string gen, Vector3 vel, float tam, Color color, Vector3 caja, float arriba, float vida, int maximo, bool rayas)
    {
        var go = new GameObject(nombre);
        go.transform.SetParent(raiz, false);
        go.AddComponent<SeguirCamara>().arriba = arriba;
        var ps = go.AddComponent<ParticleSystem>();
        var main = ps.main;
        main.simulationSpace = ParticleSystemSimulationSpace.World;
        main.startLifetime = vida;
        main.startSpeed = 0;
        main.startSize = tam * f.N("tamano");
        main.startColor = color;
        main.maxParticles = Mathf.Max(1, (int)(maximo * f.N("cantidad")));
        main.prewarm = true;
        var emision = ps.emission;
        emision.rateOverTime = main.maxParticles / vida;
        var forma = ps.shape;
        forma.shapeType = ParticleSystemShapeType.Box;
        forma.scale = caja;
        var v = ps.velocityOverLifetime;
        v.enabled = true;
        v.space = ParticleSystemSimulationSpace.World;
        v.x = vel.x; v.y = vel.y; v.z = vel.z;
        if (!rayas)
        {
            var ruido = ps.noise;
            ruido.enabled = true;
            ruido.strength = 0.5f;
        }
        var r = go.GetComponent<ParticleSystemRenderer>();
        var mat = new Material(MaterialParticulas());
        AssetDatabase.CreateAsset(mat, gen + "/" + nombre + ".mat");
        r.sharedMaterial = mat;
        if (rayas) { r.renderMode = ParticleSystemRenderMode.Stretch; r.lengthScale = 1; r.velocityScale = 0.04f; }
    }

    // URP se usa por su nombre: así el importador compila también en proyectos que no lo tienen.
    static Type Tipo(string nombre)
    {
        foreach (var a in AppDomain.CurrentDomain.GetAssemblies()) { var t = a.GetType(nombre); if (t != null) return t; }
        return null;
    }

    // Con `zona`, los efectos solo actúan dentro de su caja y se mezclan en `mezcla` metros.
    static void Postproceso(Dictionary<string, Efecto> todos, string ruta, Transform raiz, string nombre, GameObject zona, float mezcla)
    {
        var e = new Dictionary<string, Efecto>();
        foreach (var k in new[] { "bloom", "grading", "dof", "motion", "vignette", "exposure" }) e[k] = todos.ContainsKey(k) ? todos[k] : new Efecto { valores = new CicloAmbiente.Propiedad[0] };
        // Apagado dentro de una zona: se pone a cero para tapar el general.
        if (zona != null) foreach (var k in new[] { "bloom", "vignette", "exposure" }) if (todos.ContainsKey(k) && !todos[k].activo) { e[k].activo = true; foreach (var p in e[k].valores) if (!p.color && (p.nombre == "intensidad" || p.nombre == "fuerza" || p.nombre == "valor")) p.v[0] = 0; }
        bool algo = false;
        foreach (var k in new[] { "bloom", "grading", "dof", "motion", "vignette", "exposure" }) algo |= e[k].activo;
        if (!algo) return;
        const string URP = "UnityEngine.Rendering.Universal.";
        Type tVolumen = Tipo("UnityEngine.Rendering.Volume"), tPerfil = Tipo("UnityEngine.Rendering.VolumeProfile");
        if (tVolumen == null || tPerfil == null || Tipo(URP + "Bloom") == null)
        {
            Debug.LogWarning("TerraForja: los efectos de imagen necesitan URP. Instálalo y vuelve a importar el mapa.");
            return;
        }
        var perfil = ScriptableObject.CreateInstance(tPerfil);
        AssetDatabase.CreateAsset(perfil, ruta);
        Action<string, object[]> poner = (tipo, pares) =>
        {
            var t = Tipo(URP + tipo);
            if (t == null) return;
            var c = (UnityEngine.Object)tPerfil.GetMethod("Add", new[] { typeof(Type), typeof(bool) }).Invoke(perfil, new object[] { t, false });
            for (int i = 0; i < pares.Length; i += 2)
            {
                var campo = t.GetField((string)pares[i]);
                if (campo == null) continue;
                var p = campo.GetValue(c);
                var valor = p.GetType().GetProperty("value");
                object x = pares[i + 1];
                if (valor.PropertyType.IsEnum) x = Enum.ToObject(valor.PropertyType, x);
                valor.SetValue(p, x, null);
                p.GetType().GetProperty("overrideState").SetValue(p, true, null);
            }
            AssetDatabase.AddObjectToAsset(c, perfil);
        };
        if (e["bloom"].activo) poner("Bloom", new object[] { "intensity", e["bloom"].N("intensidad") * 1.5f, "threshold", e["bloom"].N("umbral"), "scatter", e["bloom"].N("radio") });
        if (e["vignette"].activo) poner("Vignette", new object[] { "intensity", e["vignette"].N("fuerza"), "smoothness", e["vignette"].N("suavidad"), "color", e["vignette"].C("color") });
        if (e["motion"].activo) poner("MotionBlur", new object[] { "intensity", Mathf.Clamp01(e["motion"].N("fuerza")) });
        if (e["dof"].activo) poner("DepthOfField", new object[] { "mode", 1, "gaussianStart", e["dof"].N("enfoque") + e["dof"].N("rango") / 2, "gaussianEnd", e["dof"].N("enfoque") * 1.5f + e["dof"].N("rango"), "gaussianMaxRadius", Mathf.Clamp(e["dof"].N("desenfoque"), 0.5f, 1.5f) });
        if (e["grading"].activo || e["exposure"].activo)
        {
            var g = e["grading"];
            float ev = (e["exposure"].activo ? e["exposure"].N("valor") : 0) + (g.activo ? Mathf.Log(g.N("brillo"), 2) : 0);
            poner("ColorAdjustments", new object[] { "postExposure", ev, "contrast", g.activo ? (g.N("contraste") - 1) * 100 : 0f, "saturation", g.activo ? (g.N("saturacion") - 1) * 100 : 0f });
            if (g.activo) poner("WhiteBalance", new object[] { "temperature", g.N("temperatura") * 60, "tint", g.N("matiz") * 60 });
        }
        var vol = (zona != null ? zona : new GameObject(nombre)).AddComponent(tVolumen);
        if (zona == null) vol.transform.SetParent(raiz, false);
        else { tVolumen.GetField("blendDistance").SetValue(vol, mezcla); tVolumen.GetField("priority").SetValue(vol, 1f); }
        tVolumen.GetProperty("isGlobal").SetValue(vol, zona == null, null);
        tVolumen.GetField("sharedProfile").SetValue(vol, perfil);
        EditorUtility.SetDirty(perfil);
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
        var pendientes = new List<KeyValuePair<GameObject, Objeto>>();
        var modelos = new Dictionary<int, GameObject>();
        var versiones = new Dictionary<string, KeyValuePair<GameObject, Dictionary<string, Material>>>();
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
            if (o.detalle != null && o.detalle.Length > 0) pendientes.Add(new KeyValuePair<GameObject, Objeto>(go, o));
            Vector3 escala = go.transform.localScale;
            go.transform.SetParent(r.tipo == "horizonte" ? horizonte : o.sembrado ? vegetacion : objetos, false);
            go.transform.localPosition = V(o.p);
            go.transform.localRotation = new Quaternion(o.q[0], o.q[1], o.q[2], o.q[3]);
            go.transform.localScale = Vector3.Scale(escala, V(o.s));
            if (r.colision && !propio)
            {
                // Los árboles chocan solo con el tronco: así se puede pasar entre las hojas.
                var tronco = string.IsNullOrEmpty(r.tronco) ? null : AssetDatabase.LoadAssetAtPath<GameObject>(dir + "/" + r.tronco);
                var soloTronco = tronco != null ? tronco.GetComponentInChildren<MeshFilter>() : null;
                foreach (var f in go.GetComponentsInChildren<MeshFilter>())
                {
                    f.gameObject.AddComponent<MeshCollider>().sharedMesh = soloTronco != null ? soloTronco.sharedMesh : f.sharedMesh;
                    if (soloTronco != null) break;
                }
            }
            if (!propio && r.versiones != null && r.versiones.Length > 0) Versiones(go, r.versiones, o.recurso, dir, gen, versiones);
            if (o.sembrado) GameObjectUtility.SetStaticEditorFlags(go, StaticEditorFlags.BatchingStatic | StaticEditorFlags.OccludeeStatic);
        }
        for (int i = 0; i < pendientes.Count; i++) foreach (var d in pendientes[i].Value.detalle) Detalle(pendientes[i].Key, d, gen, i);
    }

    // De cerca el modelo completo, a media distancia el ligero y a lo lejos una foto en dos planos.
    static void Versiones(GameObject go, Version[] lista, int recurso, string dir, string gen, Dictionary<string, KeyValuePair<GameObject, Dictionary<string, Material>>> listas)
    {
        float[] cambios = { 0.35f, 0.12f, 0.004f };
        var lods = new List<LOD> { new LOD(cambios[0], go.GetComponentsInChildren<Renderer>()) };
        for (int k = 0; k < lista.Length && k < 2; k++)
        {
            string clave = recurso + "_" + k;
            KeyValuePair<GameObject, Dictionary<string, Material>> d;
            if (!listas.TryGetValue(clave, out d))
            {
                d = new KeyValuePair<GameObject, Dictionary<string, Material>>(AssetDatabase.LoadAssetAtPath<GameObject>(dir + "/" + lista[k].modelo), CrearMateriales(lista[k].materiales, dir, gen));
                listas[clave] = d;
            }
            if (d.Key == null) continue;
            var h = (GameObject)PrefabUtility.InstantiatePrefab(d.Key);
            h.name = "Version" + (k + 1);
            h.transform.SetParent(go.transform, false);
            PonerMateriales(h, d.Value);
            lods.Add(new LOD(cambios[k + 1], h.GetComponentsInChildren<Renderer>()));
        }
        if (lods.Count < 2) return;
        var grupo = go.AddComponent<LODGroup>();
        grupo.SetLODs(lods.ToArray());
        grupo.RecalculateBounds();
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
