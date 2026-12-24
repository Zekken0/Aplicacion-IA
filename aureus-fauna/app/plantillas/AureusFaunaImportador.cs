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
            foreach (var clip in AssetDatabase.LoadAllAssetsAtPath(ruta).OfType<AnimationClip>())
            {
                var estado = estados.AddState(clip.name);
                estado.motion = clip;
                if (clip.name == "aletear" || clip.name == "nadar") estados.defaultState = estado;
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
