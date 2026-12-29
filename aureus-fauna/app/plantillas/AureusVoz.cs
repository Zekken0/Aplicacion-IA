// Creado por Aureus Fauna. La voz del animal, en 3D: se oye mas o menos segun lo cerca que estes.
// Suena sola cada cierto tiempo, y en el acto con algunos movimientos (aullar, atacar, embestir...).
//
//   GetComponent<AureusFauna.AureusVoz>().Hablar();   que suene ahora
using UnityEngine;

namespace AureusFauna
{
    [AddComponentMenu("Aureus Fauna/Voz")]
    [RequireComponent(typeof(AudioSource))]
    public class AureusVoz : MonoBehaviour
    {
        [Tooltip("Las voces de siempre. Cada vez suena una distinta.")]
        public AudioClip[] voces = new AudioClip[0];
        [Tooltip("Las de los movimientos especiales. Si está vacío, usa las de siempre.")]
        public AudioClip[] vocesAccion = new AudioClip[0];
        [Tooltip("Movimientos que suenan en el acto.")]
        public string[] alActo = new string[0];
        [Tooltip("De ellos, los que usan las voces especiales.")]
        public string[] conAccion = new string[0];
        public float tono = 1;
        [Min(0.5f)] public float cadaMinimo = 12;
        [Min(0.5f)] public float cadaMaximo = 35;
        public bool callado;

        static AudioListener oyente;
        AudioSource fuente;
        Animator animador;
        AureusAnimal animal;
        AureusCerebro cerebro;
        float espera;
        int ultima = -1, estado;
        float avance;
        bool especial, accion, muerto;

        void Awake()
        {
            fuente = GetComponent<AudioSource>();
            animal = GetComponent<AureusAnimal>();
            cerebro = GetComponent<AureusCerebro>();
            if (animal == null) animador = GetComponentInChildren<Animator>();
            else { Empezar(Animator.StringToHash(animal.movimiento)); animal.MovimientoIniciado += m => Empezar(Animator.StringToHash(m)); }
            espera = Random.Range(0.3f, 1f) * cadaMaximo; // para que no hablen todos a la vez
        }

        void Update()
        {
            if (animador != null && animador.runtimeAnimatorController != null)
            {
                var e = animador.IsInTransition(0) ? animador.GetNextAnimatorStateInfo(0) : animador.GetCurrentAnimatorStateInfo(0);
                if (e.shortNameHash != estado || e.normalizedTime < avance) Empezar(e.shortNameHash);
                avance = e.normalizedTime;
            }
            if (muerto || fuente.isPlaying) return;
            espera -= Time.deltaTime;
            if (espera > 0) return;
            if (cerebro != null && cerebro.Dormido()) espera = 5; // dormido no hace ruido
            else Hablar();
        }

        void Empezar(int movimiento)
        {
            estado = movimiento;
            muerto = movimiento == Animator.StringToHash("morir");
            especial = Contiene(alActo, movimiento);
            accion = Contiene(conAccion, movimiento);
            if (muerto) fuente.Stop();
            else if (especial) Hablar();
        }

        static bool Contiene(string[] lista, int estado)
        {
            foreach (var m in lista) if (Animator.StringToHash(m) == estado) return true;
            return false;
        }

        public void Hablar()
        {
            // Mientras sigue en un movimiento especial (por ejemplo, aullando), repite más a menudo.
            espera = especial ? Random.Range(1f, 3f) : Random.Range(cadaMinimo, cadaMaximo);
            var lista = accion && vocesAccion.Length > 0 ? vocesAccion : voces;
            if (callado || lista.Length == 0 || !SeOye()) return;
            var i = Random.Range(0, lista.Length);
            if (i == ultima && lista.Length > 1) i = (i + 1) % lista.Length;
            ultima = i;
            fuente.clip = lista[i];
            fuente.pitch = tono * Random.Range(0.96f, 1.04f);
            fuente.Play();
        }

        bool SeOye()
        {
            if (oyente == null) oyente = FindObjectOfType<AudioListener>();
            return oyente == null || Vector3.Distance(oyente.transform.position, transform.position) < fuente.maxDistance;
        }
    }
}
