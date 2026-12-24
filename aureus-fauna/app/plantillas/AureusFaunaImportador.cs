// Creado por Aureus Fauna. Por cada modelo de AureusFauna/Modelos prepara un prefab animado en AureusFauna/Prefabs.
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace AureusFauna
{
    public class AureusFaunaImportador : AssetPostprocessor
    {
        const string Modelos = "/AureusFauna/Modelos/";
        // Movimientos que se reproducen una sola vez. El resto va en bucle.
        static readonly string[] UnaVez = { "alerta", "atacar", "aterrizar", "bostezar", "coletazo", "despegar", "echarse", "embestir", "herido", "levantarse", "morder", "morir", "saltar", "zarpazo" };
        static readonly string[] Inicio = { "caminar", "aletear", "nadar", "reposo" };

        static void OnPostprocessAllAssets(string[] nuevos, string[] borrados, string[] movidos, string[] antes)
        {
            if (nuevos.Any(EsModelo)) EditorApplication.delayCall += Pendientes;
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
            var hechos = lista.Count(Preparar);
            if (hechos > 0) AssetDatabase.SaveAssets();
            if (hechos > 0 || avisar) Debug.Log($"Aureus Fauna: {hechos} prefabs nuevos de {lista.Length} modelos.");
        }

        // Cambia los materiales por los de sombra en dos tonos. Si el shader no sirve en este proyecto (por ejemplo, en HDRP), se quedan los originales.
        static void Anime(GameObject copia, string raiz, string id)
        {
            var shader = AssetDatabase.LoadAssetAtPath<Shader>($"{raiz}/AureusAnime.shader");
            if (shader == null || !shader.isSupported || ShaderUtil.ShaderHasError(shader))
            {
                Debug.LogWarning($"Aureus Fauna: {id} se queda sin sombra de dos tonos, el shader no funciona en este proyecto.");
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
                        nuevo.SetFloat("_Plano", plano ? 1 : 0);
                        // El contorno es una copia del reves: solo se ve bien si se oculta la cara de atras.
                        nuevo.SetFloat("_Cara", viejo.name.StartsWith("linea") && !viejo.name.StartsWith("linea_doble") ? 2 : 0);
                        AssetDatabase.CreateAsset(nuevo, $"{raiz}/Materiales/{id}_{hechos.Count}_{viejo.name.Replace('/', '_')}.mat");
                        hechos[viejo] = nuevo;
                    }
                    lista[i] = nuevo;
                }
                r.sharedMaterials = lista;
            }
        }

        static bool EsModelo(string ruta) => ruta.Contains(Modelos) && ruta.EndsWith(".glb");

        static bool Preparar(string ruta)
        {
            var modelo = AssetDatabase.LoadAssetAtPath<GameObject>(ruta);
            if (modelo == null) return false;
            var raiz = Path.GetDirectoryName(Path.GetDirectoryName(ruta)).Replace('\\', '/');
            var id = Path.GetFileNameWithoutExtension(ruta);
            var destino = $"{raiz}/Prefabs/{id}.prefab";
            // No se toca un prefab que ya existe: puede tener cambios del usuario.
            if (File.Exists(destino)) return false;
            foreach (var c in new[] { "Prefabs", "Animadores" })
                if (!AssetDatabase.IsValidFolder($"{raiz}/{c}")) AssetDatabase.CreateFolder(raiz, c);

            var control = AnimatorController.CreateAnimatorControllerAtPath($"{raiz}/Animadores/{id}.controller");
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

            var copia = (GameObject)PrefabUtility.InstantiatePrefab(modelo);
            var animador = copia.GetComponentInChildren<Animator>();
            if (animador == null) animador = copia.AddComponent<Animator>();
            animador.runtimeAnimatorController = control;
            if (id.EndsWith("_anime")) Anime(copia, raiz, id);
            PrefabUtility.SaveAsPrefabAsset(copia, destino);
            Object.DestroyImmediate(copia);
            return true;
        }
    }
}
