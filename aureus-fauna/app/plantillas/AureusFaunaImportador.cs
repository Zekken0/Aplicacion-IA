// Creado por Aureus Fauna. Por cada modelo de AureusFauna/Modelos prepara un prefab animado en AureusFauna/Prefabs.
// Los que acaban en _lod gastan poco de lejos: llevan la version minima y cargan el modelo completo al acercarse.
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace AureusFauna
{
    public class AureusFaunaImportador : AssetPostprocessor
    {
        const string Modelos = "/AureusFauna/Modelos/", Lejos = Modelos + "Lejos/";
        // Movimientos que se reproducen una sola vez. El resto va en bucle.
        static readonly string[] UnaVez = { "alerta", "atacar", "aterrizar", "bostezar", "coletazo", "despegar", "echarse", "embestir", "herido", "levantarse", "morder", "morir", "saltar", "zarpazo" };
        static readonly string[] Inicio = { "caminar", "aletear", "nadar", "reposo" };

        static void OnPostprocessAllAssets(string[] nuevos, string[] borrados, string[] movidos, string[] antes)
        {
            if (nuevos.Any(r => EsModelo(r) || EsLejos(r) || EsVoz(r) || EsConducta(r))) EditorApplication.delayCall += Pendientes;
        }

        // Los modelos suelen importarse antes de que Unity compile este script: se revisan también al cargar.
        [InitializeOnLoadMethod]
        static void AlCargar() => EditorApplication.delayCall += Pendientes;

        static void Pendientes() => PrepararTodos(false);

        [MenuItem("Tools/Aureus Fauna/Preparar animales")]
        static void DesdeMenu() => PrepararTodos(true);

        static void PrepararTodos(bool avisar)
        {
            var lista = AssetDatabase.GetAllAssetPaths().Where(EsModelo).ToArray();
            if (lista.Length == 0) return;
            if (lista.All(r => AssetDatabase.LoadAssetAtPath<GameObject>(r) == null))
            {
                if (avisar) Debug.LogWarning("Aureus Fauna: falta el paquete glTFast (com.unity.cloud.gltfast). Se instala en Window > Package Manager.");
                return;
            }
            var hechos = lista.Count(Preparar) + AssetDatabase.GetAllAssetPaths().Where(EsLejos).ToArray().Count(PrepararLejos);
            hechos += AssetDatabase.GetAllAssetPaths().Where(EsVoz).ToArray().Sum(PonerVoces);
            hechos += AssetDatabase.GetAllAssetPaths().Where(EsConducta).ToArray().Sum(PonerCerebros);
            if (hechos > 0) AssetDatabase.SaveAssets();
            if (hechos > 0 || avisar) Debug.Log($"Aureus Fauna: {hechos} prefabs preparados de {lista.Length} modelos.");
        }

        // Cambia los materiales por los de Aureus Fauna. Si el shader no sirve en este proyecto (por ejemplo, en HDRP), se quedan los originales.
        static void Materiales(GameObject copia, string raiz, string id, bool anime)
        {
            var shader = AssetDatabase.LoadAssetAtPath<Shader>($"{raiz}/{(anime ? "AureusAnime" : "AureusRealista")}.shader");
            if (shader == null || !shader.isSupported || ShaderUtil.ShaderHasError(shader))
            {
                Debug.LogWarning($"Aureus Fauna: {id} conserva sus materiales originales, el shader no funciona en este proyecto.");
                return;
            }
            if (!AssetDatabase.IsValidFolder($"{raiz}/Materiales")) AssetDatabase.CreateFolder(raiz, "Materiales");
            var hechos = new System.Collections.Generic.Dictionary<Material, Material>();
            foreach (var r in copia.GetComponentsInChildren<Renderer>())
            {
                var lista = r.sharedMaterials;
                for (var i = 0; i < lista.Length; i++)
                {
                    var viejo = lista[i];
                    if (viejo == null) continue;
                    if (!hechos.TryGetValue(viejo, out var nuevo))
                    {
                        nuevo = new Material(shader) { name = viejo.name };
                        var plano = viejo.name.StartsWith("linea") || viejo.name.StartsWith("ojo");
                        foreach (var p in new[] { "baseColorTexture", "_BaseMap", "_MainTex" })
                            if (viejo.HasProperty(p) && viejo.GetTexture(p) != null) { nuevo.SetTexture("_MainTex", viejo.GetTexture(p)); break; }
                        foreach (var p in new[] { "baseColorFactor", "_BaseColor", "_Color" })
                            if (viejo.HasProperty(p)) { nuevo.SetColor("_Color", viejo.GetColor(p)); break; }
                        if (!anime && viejo.HasProperty("normalTexture") && viejo.GetTexture("normalTexture") != null) nuevo.SetTexture("_Relieve", viejo.GetTexture("normalTexture"));
                        if (!anime && viejo.HasProperty("roughnessFactor")) nuevo.SetFloat("_Rugosidad", viejo.GetFloat("roughnessFactor"));
                        if (anime) nuevo.SetFloat("_Plano", plano ? 1 : 0);
                        // El contorno es una copia del reves: solo se ve bien si se oculta la cara de atras.
                        if (anime) nuevo.SetFloat("_Cara", viejo.name.StartsWith("linea") && !viejo.name.StartsWith("linea_doble") ? 2 : 0);
                        var archivo = $"{raiz}/Materiales/{id}_{hechos.Count}_{viejo.name.Replace('/', '_')}.mat";
                        var hecho = AssetDatabase.LoadAssetAtPath<Material>(archivo);
                        if (hecho != null) nuevo = hecho; else AssetDatabase.CreateAsset(nuevo, archivo);
                        hechos[viejo] = nuevo;
                    }
                    lista[i] = nuevo;
                }
                r.sharedMaterials = lista;
            }
        }

        static bool EsModelo(string ruta) => ruta.Contains(Modelos) && !ruta.Contains(Lejos) && ruta.EndsWith(".glb");
        static bool EsConducta(string ruta) => ruta.EndsWith("/AureusFauna/Conducta/conducta.json");
        static bool EsVoz(string ruta) => ruta.EndsWith("/AureusFauna/Sonidos/voces.json");
        static bool EsLejos(string ruta) => ruta.Contains(Lejos) && ruta.EndsWith(".glb");

        static bool Preparar(string ruta)
        {
            var modelo = AssetDatabase.LoadAssetAtPath<GameObject>(ruta);
            if (modelo == null) return false;
            var raiz = Path.GetDirectoryName(Path.GetDirectoryName(ruta)).Replace('\\', '/');
            var id = Path.GetFileNameWithoutExtension(ruta);
            var destino = $"{raiz}/Prefabs/{id}.prefab";
            // No se toca un prefab que ya existe: puede tener cambios del usuario.
            if (File.Exists(destino)) return false;
            var copia = Copia(ruta, raiz, id, modelo);
            if (id.EndsWith("_anime")) Materiales(copia, raiz, id, true);
            Guardar(copia, $"{raiz}/Prefabs", id);
            return true;
        }

        // Dos prefabs: el completo, en Resources para poder cargarlo de fondo, y el que se arrastra a la escena.
        static bool PrepararLejos(string ruta)
        {
            var carpeta = Path.GetDirectoryName(Path.GetDirectoryName(ruta)).Replace('\\', '/');
            var raiz = Path.GetDirectoryName(carpeta).Replace('\\', '/');
            var id = Path.GetFileNameWithoutExtension(ruta);
            if (File.Exists($"{raiz}/Prefabs/{id}_lod.prefab")) return false;
            var minimo = AssetDatabase.LoadAssetAtPath<GameObject>(ruta);
            var completo = AssetDatabase.LoadAssetAtPath<GameObject>($"{carpeta}/{id}.glb");
            if (minimo == null || completo == null) return false;
            var anime = id.EndsWith("_anime");

            var cerca = Copia($"{carpeta}/{id}.glb", raiz, id, completo);
            Materiales(cerca, raiz, id, anime);
            Guardar(cerca, $"{raiz}/Resources/AureusFauna", id);

            var animal = new GameObject(id);
            var lejos = Copia(ruta, raiz, id + "_lejos", minimo);
            lejos.name = "Lejos";
            lejos.transform.SetParent(animal.transform, false);
            Materiales(lejos, raiz, id + "_lejos", anime);
            var caja = new Bounds();
            foreach (var r in lejos.GetComponentsInChildren<Renderer>()) if (caja.size == Vector3.zero) caja = r.bounds; else caja.Encapsulate(r.bounds);
            var c = animal.AddComponent<AureusAnimal>();
            c.lejos = lejos;
            c.modeloCompleto = "AureusFauna/" + id;
            var control = (AnimatorController)lejos.GetComponentInChildren<Animator>().runtimeAnimatorController;
            c.movimiento = control.layers[0].stateMachine.defaultState.name;
            c.distancia = Mathf.Max(3, Mathf.Round(Mathf.Max(caja.size.x, caja.size.y, caja.size.z) * 14));
            Guardar(animal, $"{raiz}/Prefabs", id + "_lod");
            return true;
        }

#pragma warning disable 0649
        [System.Serializable] class Ficha { public string id; public string[] voces, accion, alActo, conAccion; public float tono, alcance, minimo, maximo; }
        [System.Serializable] class Fichas { public Ficha[] animales; }
        [System.Serializable] class Conducta
        {
            public string id, especie;
            public int tipo, agua, conJugador;
            public float miedo, territorio, andar, trotar, correr, radio, alto, largo, manada, crucero, nado, calado, ganasDeAndar;
            public Vector3 pasos;
            public bool planea, fondo, saltitos;
            public string[] sigueA, presas, teme, unaVez;
            public Vector2 ratosDeVuelo;
            public int percha, actividad;
            public float radioSuelo;
            public string bebe, duerme;
            public AureusCerebro.Rato[] calma;
        }
        [System.Serializable] class Conductas { public Conducta[] animales; }
#pragma warning restore 0649

        // Pone la voz a los prefabs que no la tienen, sin tocar lo demás. La lista ya puesta se anota en voces.json.meta, para no volver a ponerla si la quitas.
        static int PonerVoces(string ruta)
        {
            var carpeta = Path.GetDirectoryName(ruta).Replace('\\', '/');
            var raiz = Path.GetDirectoryName(carpeta).Replace('\\', '/');
            var importador = AssetImporter.GetAtPath(ruta);
            if (importador == null) return 0;
            var puestas = new System.Collections.Generic.HashSet<string>(importador.userData.Split(','));
            var cuantas = 0;
            foreach (var f in JsonUtility.FromJson<Fichas>(File.ReadAllText(ruta)).animales)
                foreach (var nombre in new[] { f.id, f.id + "_lod" })
                {
                    var destino = $"{raiz}/Prefabs/{nombre}.prefab";
                    if (puestas.Contains(nombre) || !File.Exists(destino)) continue;
                    var voces = Clips(carpeta, f.voces);
                    var accion = Clips(carpeta, f.accion);
                    if (voces.Length < f.voces.Length || accion.Length < f.accion.Length) continue; // los sonidos aún se están importando
                    var copia = PrefabUtility.LoadPrefabContents(destino);
                    if (copia.GetComponent<AureusVoz>() == null)
                    {
                        var v = copia.AddComponent<AureusVoz>(); // añade también el AudioSource
                        v.voces = voces;
                        v.vocesAccion = accion;
                        v.alActo = f.alActo;
                        v.conAccion = f.conAccion;
                        v.tono = f.tono;
                        v.cadaMinimo = f.minimo;
                        v.cadaMaximo = f.maximo;
                        var s = copia.GetComponent<AudioSource>();
                        s.playOnAwake = false;
                        s.spatialBlend = 1;
                        s.dopplerLevel = 0;
                        s.minDistance = f.alcance / 12;
                        s.maxDistance = f.alcance;
                        s.rolloffMode = AudioRolloffMode.Linear;
                        PrefabUtility.SaveAsPrefabAsset(copia, destino);
                        cuantas++;
                    }
                    PrefabUtility.UnloadPrefabContents(copia);
                    puestas.Add(nombre);
                }
            var lista = string.Join(",", puestas.Where(p => p != "").ToArray());
            if (lista != importador.userData) { importador.userData = lista; EditorUtility.SetDirty(importador); AssetDatabase.WriteImportSettingsIfDirty(ruta); }
            return cuantas;
        }

        // Pone el cerebro a los prefabs que no lo tienen, sin tocar lo demás. Igual que las voces: si lo quitas, no vuelve.
        static int PonerCerebros(string ruta)
        {
            var raiz = Path.GetDirectoryName(Path.GetDirectoryName(ruta)).Replace('\\', '/');
            var importador = AssetImporter.GetAtPath(ruta);
            if (importador == null) return 0;
            var puestas = new System.Collections.Generic.HashSet<string>(importador.userData.Split(','));
            var cuantas = 0;
            foreach (var f in JsonUtility.FromJson<Conductas>(File.ReadAllText(ruta)).animales)
                foreach (var nombre in new[] { f.id, f.id + "_lod" })
                {
                    var destino = $"{raiz}/Prefabs/{nombre}.prefab";
                    if (puestas.Contains(nombre) || !File.Exists(destino)) continue;
                    var copia = PrefabUtility.LoadPrefabContents(destino);
                    if (copia.GetComponent<AureusCerebro>() == null)
                    {
                        var c = copia.AddComponent<AureusCerebro>();
                        c.especie = f.especie; c.tipo = (AureusCerebro.Tipo)f.tipo; c.agua = (AureusCerebro.Agua)f.agua; c.conJugador = (AureusCerebro.Jugador)f.conJugador;
                        c.miedo = f.miedo; c.territorio = f.territorio; c.andar = f.andar; c.trotar = f.trotar; c.correr = f.correr; c.pasos = f.pasos;
                        c.radio = f.radio; c.alto = f.alto; c.largo = f.largo; c.manada = f.manada; c.crucero = f.crucero; c.nado = f.nado; c.calado = f.calado; c.ganasDeAndar = f.ganasDeAndar;
                        c.ratosDeVuelo = f.ratosDeVuelo; c.percha = f.percha; c.actividad = f.actividad; c.radioSuelo = f.radioSuelo; c.bebe = f.bebe; c.duerme = f.duerme;
                        c.planea = f.planea; c.fondo = f.fondo; c.saltitos = f.saltitos; c.sigueA = f.sigueA; c.presas = f.presas; c.teme = f.teme; c.unaVez = f.unaVez; c.calma = f.calma;
                        PrefabUtility.SaveAsPrefabAsset(copia, destino);
                        cuantas++;
                    }
                    PrefabUtility.UnloadPrefabContents(copia);
                    puestas.Add(nombre);
                }
            var lista = string.Join(",", puestas.Where(p => p != "").ToArray());
            if (lista != importador.userData) { importador.userData = lista; EditorUtility.SetDirty(importador); AssetDatabase.WriteImportSettingsIfDirty(ruta); }
            return cuantas;
        }

        // Tools > Aureus Fauna > Crear escena de prueba: un terreno con casa, valla, árboles y lago, y los animales que haya en Prefabs.
        [MenuItem("Tools/Aureus Fauna/Crear escena de prueba")]
        static void EscenaDePrueba()
        {
            if (!UnityEditor.SceneManagement.EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
            UnityEditor.SceneManagement.EditorSceneManager.NewScene(UnityEditor.SceneManagement.NewSceneSetup.DefaultGameObjects);
            var malla = new Mesh { name = "Suelo" };
            const int n = 90;
            var v = new Vector3[(n + 1) * (n + 1)];
            var t = new System.Collections.Generic.List<int>();
            for (var i = 0; i <= n; i++)
                for (var j = 0; j <= n; j++)
                {
                    v[i * (n + 1) + j] = new Vector3(i - n / 2f, Altura(i - n / 2f, j - n / 2f), j - n / 2f);
                    if (i == n || j == n) continue;
                    var a = i * (n + 1) + j;
                    t.AddRange(new[] { a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1 });
                }
            malla.vertices = v;
            malla.triangles = t.ToArray();
            malla.RecalculateNormals();
            malla.RecalculateBounds();
            var suelo = Pieza(PrimitiveType.Plane, "Suelo", Vector3.zero, Vector3.one, new Color(0.38f, 0.5f, 0.25f));
            suelo.GetComponent<MeshFilter>().sharedMesh = malla;
            suelo.GetComponent<MeshCollider>().sharedMesh = malla;
            var lago = Pieza(PrimitiveType.Plane, "Lago", new Vector3(18, -0.6f, 14), new Vector3(4, 1, 4), new Color(0.12f, 0.38f, 0.5f));
            Object.DestroyImmediate(lago.GetComponent<Collider>());
            Pieza(PrimitiveType.Cube, "Casa", new Vector3(-10, 2, -8), new Vector3(9, 3.4f, 6), new Color(0.85f, 0.78f, 0.66f));
            Pieza(PrimitiveType.Cube, "Casa", new Vector3(-15, 2, -2.5f), new Vector3(4, 3.4f, 5.5f), new Color(0.82f, 0.74f, 0.62f));
            Pieza(PrimitiveType.Cube, "Tejado", new Vector3(-10, 3.95f, -8), new Vector3(9.8f, 0.5f, 6.8f), new Color(0.55f, 0.24f, 0.18f));
            Pieza(PrimitiveType.Cube, "Tejado", new Vector3(-15, 3.95f, -2.5f), new Vector3(4.8f, 0.5f, 6.3f), new Color(0.55f, 0.24f, 0.18f));
            for (var i = 0; i < 7; i++) Pieza(PrimitiveType.Cube, "Valla", new Vector3(2 + i * 2, Altura(2 + i * 2, -18) + 0.5f, -18), new Vector3(2, 1.1f, 0.15f), new Color(0.45f, 0.32f, 0.2f));
            var azar = new System.Random(7);
            float Azar(float a, float b) => a + (float)azar.NextDouble() * (b - a);
            for (var i = 0; i < 26; i++)
            {
                float x = Azar(-40, 40), z = Azar(-40, 40), y = Altura(x, z);
                if (y < 0 || new Vector2(x + 11, z + 6).magnitude < 12) continue;
                Pieza(PrimitiveType.Cylinder, "Tronco", new Vector3(x, y + 1.2f, z), new Vector3(0.45f, 1.3f, 0.45f), new Color(0.36f, 0.25f, 0.17f));
                Pieza(PrimitiveType.Sphere, "Copa", new Vector3(x, y + 3.4f, z), Vector3.one * 2.9f, new Color(0.22f, 0.4f, 0.18f));
            }
            for (var i = 0; i < 4; i++)
            {
                var m = new GameObject("Borde", typeof(BoxCollider));
                m.transform.position = new[] { new Vector3(0, 0, 44.5f), new Vector3(0, 0, -44.5f), new Vector3(44.5f, 0, 0), new Vector3(-44.5f, 0, 0) }[i];
                m.GetComponent<BoxCollider>().size = i < 2 ? new Vector3(90, 30, 1) : new Vector3(1, 30, 90);
            }
            var prefabs = AssetDatabase.FindAssets("_lod t:Prefab").Select(AssetDatabase.GUIDToAssetPath).Where(r => r.Contains("/AureusFauna/Prefabs/")).ToArray();
            if (prefabs.Length == 0) prefabs = AssetDatabase.FindAssets("t:Prefab").Select(AssetDatabase.GUIDToAssetPath).Where(r => r.Contains("/AureusFauna/Prefabs/")).ToArray();
            foreach (var r in prefabs)
            {
                var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(r);
                var cerebro = prefab.GetComponent<AureusCerebro>();
                var tipo = cerebro != null ? cerebro.tipo : AureusCerebro.Tipo.Tierra;
                float cx = Azar(-26, 26), cz = Azar(-30, 30);
                for (var k = 0; k < (prefabs.Length <= 14 ? 3 : 1); k++)
                {
                    var p = Vector3.zero;
                    for (var intento = 0; intento < 40; intento++)
                    {
                        var ancho = 4 * (1 + intento * 0.25f);
                        p = tipo == AureusCerebro.Tipo.Nada ? new Vector3(18 + Azar(-5, 5), -1.8f, 14 + Azar(-5, 5)) : new Vector3(Mathf.Clamp(cx + Azar(-ancho, ancho), -40, 40), 0, Mathf.Clamp(cz + Azar(-ancho, ancho), -40, 40));
                        if (tipo == AureusCerebro.Tipo.Nada) break;
                        p.y = Altura(p.x, p.z);
                        if (p.y > 0.05f && new Vector2(p.x + 11, p.z + 6).magnitude > 10.5f) break;
                    }
                    if (tipo == AureusCerebro.Tipo.Vuela) p.y += 8;
                    var o = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
                    o.transform.SetPositionAndRotation(p, Quaternion.Euler(0, Azar(0, 360), 0));
                }
            }
            var camara = Camera.main;
            if (camara != null) camara.transform.SetPositionAndRotation(new Vector3(20, 26, -44), Quaternion.Euler(32, -22, 0));
            Debug.Log($"Aureus Fauna: escena de prueba con {prefabs.Length} animales distintos. Dale a Play y míralos desde la vista Scene.");
        }

        static float Altura(float x, float z)
        {
            var y = Mathf.Sin(x * 0.09f) * 0.7f + Mathf.Cos(z * 0.11f + 1) * 0.6f + 0.4f + 7 * Mathf.Exp(-(Mathf.Pow(x + 30, 2) + Mathf.Pow(z - 26, 2)) / 130);
            y = Mathf.Lerp(y, 0.6f, Mathf.Exp(-(Mathf.Pow(x + 10, 2) + Mathf.Pow(z + 8, 2)) / 160) * 1.6f);
            return Mathf.Lerp(y, -4.2f, Mathf.SmoothStep(0, 1, Mathf.InverseLerp(17, 9, new Vector2(x - 18, z - 14).magnitude + Mathf.Sin(Mathf.Atan2(z - 14, x - 18) * 3) * 1.6f)));
        }

        static GameObject Pieza(PrimitiveType forma, string nombre, Vector3 p, Vector3 t, Color color)
        {
            var o = GameObject.CreatePrimitive(forma);
            o.name = nombre;
            o.transform.position = p;
            o.transform.localScale = t;
            var m = new Material(o.GetComponent<Renderer>().sharedMaterial) { color = color };
            o.GetComponent<Renderer>().sharedMaterial = m;
            return o;
        }

        static AudioClip[] Clips(string carpeta, string[] nombres) => nombres.Select(n => AssetDatabase.LoadAssetAtPath<AudioClip>($"{carpeta}/{n}.ogg")).Where(c => c != null).ToArray();

        static void CrearCarpeta(string ruta)
        {
            if (AssetDatabase.IsValidFolder(ruta)) return;
            var madre = Path.GetDirectoryName(ruta).Replace('\\', '/');
            CrearCarpeta(madre);
            AssetDatabase.CreateFolder(madre, Path.GetFileName(ruta));
        }

        static void Guardar(GameObject copia, string carpeta, string nombre)
        {
            CrearCarpeta(carpeta);
            PrefabUtility.SaveAsPrefabAsset(copia, $"{carpeta}/{nombre}.prefab");
            Object.DestroyImmediate(copia);
        }

        // El modelo en la escena, con su animador.
        static GameObject Copia(string ruta, string raiz, string id, GameObject modelo)
        {
            var copia = (GameObject)PrefabUtility.InstantiatePrefab(modelo);
            var animador = copia.GetComponentInChildren<Animator>();
            if (animador == null) animador = copia.AddComponent<Animator>();
            animador.runtimeAnimatorController = Animador(ruta, raiz, id);
            return copia;
        }

        static AnimatorController Animador(string ruta, string raiz, string id)
        {
            CrearCarpeta($"{raiz}/Animadores");
            var destino = $"{raiz}/Animadores/{id}.controller";
            var hecho = AssetDatabase.LoadAssetAtPath<AnimatorController>(destino);
            if (hecho != null && hecho.layers[0].stateMachine.states.Length > 0) return hecho;
            var control = AnimatorController.CreateAnimatorControllerAtPath(destino);
            var estados = control.layers[0].stateMachine;
            var mejor = Inicio.Length;
            foreach (var original in AssetDatabase.LoadAllAssetsAtPath(ruta).OfType<AnimationClip>())
            {
                var clip = original;
                if (UnaVez.Contains(original.name))
                {
                    // El clip importado es de solo lectura: se guarda una copia sin bucle dentro del animador.
                    clip = Object.Instantiate(original);
                    clip.name = original.name;
                    clip.wrapMode = WrapMode.Once;
                    var ajustes = AnimationUtility.GetAnimationClipSettings(clip);
                    ajustes.loopTime = false;
                    AnimationUtility.SetAnimationClipSettings(clip, ajustes);
                    AssetDatabase.AddObjectToAsset(clip, control);
                }
                var estado = estados.AddState(clip.name);
                estado.motion = clip;
                var orden = System.Array.IndexOf(Inicio, clip.name);
                if (orden >= 0 && orden < mejor) { mejor = orden; estados.defaultState = estado; }
            }
            return control;
        }
    }
}
