// Creado por Aureus Fauna. Animal que gasta poco cuando esta lejos.
// De lejos se ve una version minima. Al acercarte, el modelo completo se carga de fondo, sin parar el juego,
// y aparece poco a poco siguiendo el mismo paso. Al alejarte vuelve la minima.
//
//   GetComponent<AureusFauna.AureusAnimal>().Reproducir("correr");
using System;
using System.Collections.Generic;
using UnityEngine;

namespace AureusFauna
{
    [AddComponentMenu("Aureus Fauna/Animal")]
    public class AureusAnimal : MonoBehaviour
    {
        [Tooltip("Modelo completo: ruta dentro de una carpeta Resources.")]
        public string modeloCompleto = "";
        [Tooltip("Movimiento con el que empieza.")]
        public string movimiento = "";
        [Range(0, 4)] public float velocidad = 1;
        [Tooltip("A menos de estos metros aparece el modelo completo. Se ajusta solo al zoom de la cámara y a la escala del animal.")]
        [Min(1)] public float distancia = 15;
        [Tooltip("Segundos que tarda el cambio de uno a otro.")]
        [Min(0.05f)] public float transicion = 0.8f;
        [Tooltip("A partir de estos metros no se dibuja nada. 0 = se dibuja siempre.")]
        [Min(0)] public float ocultarA = 0;
        [Tooltip("Al alejarte, pide a Unity que libere la memoria del modelo completo, como mucho una vez por minuto. Puede dar un pequeño tirón.")]
        public bool liberarMemoria = false;
        public GameObject lejos;

        /// <summary>Avisa cuando acaba un movimiento que no se repite.</summary>
        public event Action<string> MovimientoTerminado;
        public event Action<string> MovimientoIniciado;
        /// <summary>true cuando ya se ve solo el modelo completo.</summary>
        public bool EstaCerca => mezcla >= 1;

        const float TanBase = 0.57735f; // mitad de 60 grados, la cámara normal de Unity
        static readonly int Aparicion = Shader.PropertyToID("_Aparicion"), Tono = Shader.PropertyToID("_Tono");
        Color tono = Color.white;
        static int ultimoCuadro = -1;
        static float ultimaLimpieza;

        class Capa { public GameObject objeto; public Animator animador; public Renderer[] dibujos; public bool fundido; }

        Capa capaLejos, capaCerca;
        ResourceRequest carga;
        MaterialPropertyBlock bloque;
        float mezcla, factor = 99, espera, pendiente; // mezcla: 0 = versión mínima, 1 = modelo completo
        bool quiereCerca, oculto, avisado, empezado;

        void Awake()
        {
            bloque = new MaterialPropertyBlock();
            capaLejos = Preparar(lejos);
            espera = UnityEngine.Random.value * 0.15f; // para que no miren todos la distancia en el mismo cuadro
            if (movimiento != "") Reproducir(movimiento);
        }

        void OnDestroy() => carga = null;

        public void Reproducir(string nombre)
        {
            var estado = Animator.StringToHash(nombre);
            if (!capaLejos.animador.HasState(0, estado)) { Debug.LogWarning($"Aureus Fauna: {name} no tiene el movimiento '{nombre}'.", this); return; }
            movimiento = nombre;
            avisado = false;
            pendiente = 0;
            foreach (var c in new[] { capaLejos, capaCerca })
                if (c != null)
                {
                    // Pasa de un movimiento a otro sin salto; si es el mismo, lo empieza otra vez.
                    if (empezado && c.animador.GetCurrentAnimatorStateInfo(0).shortNameHash != estado) c.animador.CrossFadeInFixedTime(estado, 0.25f, 0, 0);
                    else c.animador.Play(estado, 0, 0);
                    c.animador.Update(0);
                }
            empezado = true;
            MovimientoIniciado?.Invoke(nombre);
        }

        void Update()
        {
            espera -= Time.deltaTime;
            if (espera <= 0) { espera = 0.15f; Medir(); }
            if (quiereCerca && capaCerca == null) Cargar();
            else if (!quiereCerca) carga = null;
            float meta = quiereCerca && capaCerca != null ? 1 : 0;
            if (mezcla != meta) { mezcla = Mathf.MoveTowards(mezcla, meta, Time.deltaTime / transicion); Mezclar(); }
            Animar(Time.deltaTime);
        }

        void Medir()
        {
            var cam = Camera.main;
            if (cam == null) return;
            var d = Vector3.Distance(cam.transform.position, transform.position);
            var tan = cam.orthographic ? cam.orthographicSize / Mathf.Max(d, 0.01f) : Mathf.Tan(cam.fieldOfView * 0.5f * Mathf.Deg2Rad);
            factor = d * tan / TanBase / Mathf.Max(distancia * transform.lossyScale.x, 0.01f);
            // El margen evita que cambie sin parar cuando te quedas justo en el límite.
            quiereCerca = factor < (quiereCerca ? 1.2f : 1);
            oculto = ocultarA > 0 && d > ocultarA;
            capaLejos.objeto.SetActive(mezcla < 1 && !oculto);
        }

        void Cargar()
        {
            if (carga == null) { carga = Resources.LoadAsync<GameObject>(modeloCompleto); return; }
            // Como mucho un animal nuevo por cuadro, para no dar tirones.
            if (!carga.isDone || ultimoCuadro == Time.frameCount) return;
            var modelo = carga.asset as GameObject;
            carga = null;
            if (modelo == null)
            {
                Debug.LogWarning($"Aureus Fauna: no se pudo cargar {modeloCompleto}.", this);
                enabled = false;
                capaLejos.animador.enabled = true;
                return;
            }
            ultimoCuadro = Time.frameCount;
            var copia = Instantiate(modelo, transform, false);
            capaCerca = Preparar(copia);
            CopiarPaso(capaLejos, capaCerca);
            Mezclar();
        }

        Capa Preparar(GameObject g)
        {
            var c = new Capa { objeto = g, animador = g.GetComponentInChildren<Animator>(true), dibujos = g.GetComponentsInChildren<Renderer>(true) };
            c.animador.cullingMode = AnimatorCullingMode.AlwaysAnimate;
            c.animador.enabled = false; // lo mueve Animar, a la velocidad que haga falta
            foreach (var r in c.dibujos) foreach (var m in r.sharedMaterials) c.fundido |= m != null && m.HasProperty(Aparicion);
            return c;
        }

        static void CopiarPaso(Capa de, Capa a)
        {
            if (!a.objeto.activeInHierarchy) return;
            var e = de.animador.IsInTransition(0) ? de.animador.GetNextAnimatorStateInfo(0) : de.animador.GetCurrentAnimatorStateInfo(0);
            a.animador.Play(e.shortNameHash, 0, e.normalizedTime);
            a.animador.Update(0);
        }

        void Mezclar()
        {
            // Primero aparece el completo encima del mínimo y después se va el mínimo: así nunca se ve un hueco.
            if (capaCerca != null) Opacidad(capaCerca, Mathf.SmoothStep(0, 1, mezcla / 0.6f));
            Opacidad(capaLejos, 1 - Mathf.SmoothStep(0, 1, (mezcla - 0.5f) / 0.5f));
            var ver = mezcla < 1 && !oculto;
            if (ver != capaLejos.objeto.activeSelf)
            {
                capaLejos.objeto.SetActive(ver);
                if (ver && capaCerca != null) CopiarPaso(capaCerca, capaLejos);
            }
            if (mezcla > 0 || capaCerca == null || quiereCerca) return;
            Destroy(capaCerca.objeto);
            capaCerca = null;
            if (liberarMemoria && Time.unscaledTime - ultimaLimpieza > 60) { ultimaLimpieza = Time.unscaledTime; Resources.UnloadUnusedAssets(); }
        }

        void Opacidad(Capa c, float a)
        {
            // Sin el material de Aureus Fauna (por ejemplo, en HDRP) no hay trama: se cambia a mitad de camino.
            bloque.SetFloat(Aparicion, a);
            bloque.SetColor(Tono, tono);
            foreach (var r in c.dibujos)
            {
                r.enabled = c.fundido ? a > 0 : a >= 0.5f;
                r.SetPropertyBlock(c.fundido && (a < 1 || tono != Color.white) ? bloque : null);
            }
        }

        // Cada animal puede tener el color un poco distinto.
        public void Tenir(Color c)
        {
            tono = c;
            Mezclar();
        }

        public static void Tenir(GameObject g, Color c)
        {
            var b = new MaterialPropertyBlock();
            b.SetColor(Tono, c);
            foreach (var r in g.GetComponentsInChildren<Renderer>(true)) r.SetPropertyBlock(b);
        }

        bool EnPantalla()
        {
            foreach (var r in (mezcla >= 1 && capaCerca != null ? capaCerca : capaLejos).dibujos) if (r.isVisible) return true;
            return false;
        }

        void Animar(float dt)
        {
            pendiente += dt * velocidad;
            // De lejos bastan 20 poses por segundo, muy lejos 10, y fuera de la pantalla casi ninguna.
            var cada = !EnPantalla() ? 0.5f : mezcla > 0 ? 0 : factor < 3 ? 0.05f : 0.1f;
            if (pendiente < cada * velocidad) return;
            if (capaLejos.objeto.activeInHierarchy) capaLejos.animador.Update(pendiente);
            if (capaCerca != null) capaCerca.animador.Update(pendiente);
            pendiente = 0;
            var activa = capaCerca ?? capaLejos;
            if (avisado || !activa.objeto.activeInHierarchy) return;
            if (activa.animador.IsInTransition(0)) return;
            var e = activa.animador.GetCurrentAnimatorStateInfo(0);
            if (e.loop || e.normalizedTime < 1) return;
            avisado = true;
            MovimientoTerminado?.Invoke(movimiento);
        }
    }
}
