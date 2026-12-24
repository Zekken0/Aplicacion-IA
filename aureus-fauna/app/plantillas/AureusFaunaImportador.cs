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
            PrefabUtility.SaveAsPrefabAsset(copia, destino);
            Object.DestroyImmediate(copia);
            return true;
        }
    }
}
