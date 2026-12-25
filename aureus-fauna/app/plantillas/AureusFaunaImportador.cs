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
            if (nuevos.Any(r => EsModelo(r) || EsLejos(r) || EsVoz(r))) EditorApplication.delayCall += Pendientes;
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
