// Creado por Aureus Fauna. El comportamiento del animal: mira a su alrededor y decide qué hacer según su especie.
//
// Pasea, come, bebe, duerme, descansa, sigue a su manada, huye de sus depredadores y del jugador, o caza.
// Rodea las paredes, no se tira por los barrancos y no se mete en el agua si no sabe estar en ella.
// Los peces se quedan dentro del agua y las aves vuelan por encima de las cosas.
//
// Qué necesita tu escena:
//   Casas, árboles, suelo...  con Collider. Sin él, para el animal no existen.
//   Agua       cualquier objeto cuyo nombre lleve agua, lago, río, mar, water, lake... o que esté en la capa Water.
//   Sol        una luz direccional: cuando baja del horizonte es de noche, y cada especie duerme o se activa.
//              También puedes decidirlo tú: AureusCerebro.noche = 1 (de noche), 0 (de día) o -1 (según el sol).
//   Jugador    con la etiqueta Player.
//   Otras cosas que asusten, con el componente "Asusta a los animales".
//
//   var c = GetComponent<AureusFauna.AureusCerebro>();
//   c.activo = false;  c.IrA(sitio);  c.Asustar(desde);  c.Morir();
//   c.Ataco += presa => ...;     el cerebro no hace daño a nadie: solo avisa
using System;
using System.Collections.Generic;
using UnityEngine;
using Random = UnityEngine.Random;

namespace AureusFauna
{
    [AddComponentMenu("Aureus Fauna/Cerebro")]
    public class AureusCerebro : MonoBehaviour
    {
        public enum Tipo { Tierra, Salta, Suelo, Vuela, Nada }
        public enum Agua { Evita, Vadea, Flota, Vive }
        public enum Jugador { Huir, Ignorar, Defenderse }
        public enum Estado { Quieto, Pasear, Ir, Alerta, Huir, Cazar, Volar, Nadar, Muerto }
        [Serializable] public struct Rato { public string movimiento; public float ganas, minimo, maximo; }

        public bool activo = true;
        public string especie = "";
        public Tipo tipo;
        [Tooltip("Lo que hace si se acerca el jugador.")] public Jugador conJugador;
        [Tooltip("A esta distancia se asusta. Si te acercas, se pone alerta antes.")] public float miedo = 10;
        [Tooltip("Cuánto se aleja de donde lo pusiste. 0 = sin límite.")] public float territorio = 35;
        [Tooltip("Persigue a sus presas de vez en cuando.")] public bool cazar = true;
        [Tooltip("Cada uno sale un poco distinto: tamaño, tono y carácter. 0 = todos iguales.")] [Range(0, 2)] public float variacion = 1;
        [Tooltip("Duerme y se activa según la hora.")] public bool diaYNoche = true;
        [Tooltip("Tiene cuerpo: ni el jugador ni otros animales lo atraviesan.")] public bool solido = true;
        public LayerMask capasObstaculos = ~0;
        [Range(5, 80)] public float cuestaMaxima = 38;
        [Header("De su especie")]
        public Agua agua;
        public float andar = 1, trotar, correr = 5;
        [Tooltip("A qué velocidad están hechos los movimientos de andar, trotar y correr.")] public Vector3 pasos = new Vector3(1, 1, 5);
        public float radio = 0.3f, alto = 1, largo = 1.5f, manada, crucero = 8;
        public bool planea, fondo, saltitos;
        public float nado, calado, ganasDeAndar = 0.5f;
        [Tooltip("Aves que se posan: segundos seguidos de vuelo (mínimo y máximo).")] public Vector2 ratosDeVuelo;
        [Tooltip("Dónde les gusta parar: 0 suelo, 1 da igual, 2 en alto.")] [Range(0, 2)] public int percha;
        public float radioSuelo;
        [Tooltip("0 = de día, 1 = de noche, 2 = a cualquier hora.")] [Range(0, 2)] public int actividad;
        public string bebe = "", duerme = "";
        public string[] sigueA = new string[0], presas = new string[0], teme = new string[0], unaVez = new string[0];
        public Rato[] calma = new Rato[0];

        public event Action<Estado> EstadoCambiado;
        public event Action<Transform> Ataco;
        public event Action<Vector3> Asustado;
        public Estado estado { get; private set; }
        public float velocidadActual { get; private set; }

        const int Rumbos = 16;
        const float Lejisimos = 1e9f;
        static readonly Vector3 Ninguno = new Vector3(Lejisimos, Lejisimos, Lejisimos);
        static readonly HashSet<string> NombresAgua = new HashSet<string> { "agua", "lago", "laguna", "rio", "río", "mar", "oceano", "océano", "estanque", "charca", "piscina", "water", "lake", "river", "sea", "ocean", "pond", "pool" };
        static readonly List<AureusCerebro> todos = new List<AureusCerebro>();
        static readonly List<Bounds> aguas = new List<Bounds>();
        static readonly List<Transform> jugadores = new List<Transform>();
        static readonly RaycastHit[] golpes = new RaycastHit[24];
        public static int noche = -1; // -1 = lo dice el sol
        static bool esNoche;
        static Light sol;
        static readonly List<Collider> tapas = new List<Collider>(); // obstáculos en los que posarse
        static float aguasEn = -100, jugadoresEn = -100;

        AureusAnimal animal;
        Animator animador;
        readonly Dictionary<string, float> duraciones = new Dictionary<string, float>();
        Collider cuerpo;
        Vector3 hogar, rumbo, arriba = Vector3.up, destino = Ninguno, hacia, antes, peligroDe = Ninguno, inercia, choque, desvio;
        Transform objetivo;
        bool listo, haySuelo, flota, mio = true, rutaCorta;
        float quiere, resta, piensa, junta, cada, dp, hambre, aliento = 1, lado, ladoResta, atasco, pausa, fase, ladeo, sube, escala = 1, planoCuesta, caida, ultimoTecho = -Lejisimos, finY, restaSalto, aletea, ladeoMeta, desvioResta;
        int atascos, vuelo; // vuelo de las aves de suelo: 0 en tierra, 1 despega, 2 va a posarse, 3 aterriza, 4 un buen rato en el aire
        float sed, vuelaResta;
        bool enAlto, curioso; // enAlto: posado en una rama o un poste, no puede andar
        Vector3 encara, p0, v0;
        Llegada alLlegar;
        class Llegada { public string movimiento; public float segundos; public Vector3 hacia; }
        string clip = "";
        readonly List<KeyValuePair<string, float>> cola = new List<KeyValuePair<string, float>>();
        List<Vector3> ruta = new List<Vector3>();
        Vector3 rutaMeta;
        Plan plan;
        Bounds? charco;

        class Plan
        {
            public Vector3 origen, meta;
            public float c, mejorD;
            public Vector2Int mejor;
            public int vistas;
            public readonly Dictionary<Vector2Int, float> g = new Dictionary<Vector2Int, float>(), y = new Dictionary<Vector2Int, float>();
            public readonly Dictionary<Vector2Int, Vector2Int> de = new Dictionary<Vector2Int, Vector2Int>();
            public readonly HashSet<Vector2Int> hechas = new HashSet<Vector2Int>();
            public readonly List<KeyValuePair<float, Vector2Int>> abiertas = new List<KeyValuePair<float, Vector2Int>>(); // de mayor a menor nota
            public Vector3 En(Vector2Int k) => new Vector3(origen.x + k.x * c, y.TryGetValue(k, out var v) ? v : origen.y, origen.z + k.y * c);
            public void Meter(float nota, Vector2Int k)
            {
                int a = 0, b = abiertas.Count;
                while (a < b) { var m = (a + b) / 2; if (abiertas[m].Key > nota) a = m + 1; else b = m; }
                abiertas.Insert(a, new KeyValuePair<float, Vector2Int>(nota, k));
            }
        }

        void OnEnable() => todos.Add(this);
        void OnDisable() => todos.Remove(this);

        void Start()
        {
            animal = GetComponent<AureusAnimal>();
            animador = animal != null ? animal.lejos.GetComponentInChildren<Animator>(true) : GetComponentInChildren<Animator>();
            if (animador != null && animador.runtimeAnimatorController != null)
                foreach (var c in animador.runtimeAnimatorController.animationClips) duraciones[c.name] = c.length;
            if (animal != null) animal.MovimientoIniciado += OtroMovimiento;
            SerUnoMismo();
            escala = Mathf.Max(transform.lossyScale.x, 0.001f);
            hogar = antes = transform.position;
            rumbo = Plano(transform.forward, Vector3.forward);
            hacia = rumbo;
            hambre = Random.Range(15f, 50f);
            sed = Random.Range(20f, 120f);
            piensa = Random.value * 0.3f;
            planoCuesta = Mathf.Cos(cuestaMaxima * Mathf.Deg2Rad);
            if (solido && radio * escala > 0.12f && tipo == Tipo.Tierra)
            {
                var o = new GameObject("Cuerpo") { layer = gameObject.layer };
                o.transform.SetParent(transform, false);
                var r = o.AddComponent<Rigidbody>();
                r.isKinematic = true;
                var c = o.AddComponent<CapsuleCollider>();
                c.direction = 2;
                c.radius = Mathf.Min(radio, alto * 0.4f);
                c.height = Mathf.Max(largo * 0.8f, c.radius * 2);
                c.center = Vector3.up * Mathf.Max(alto * 0.5f, c.radius);
                cuerpo = c;
            }
            mio = false;
            listo = true;
            haySuelo = Rayo(transform.position, out _, out _, 300, 1);
            caida = 0.01f; // empieza por poner los pies en el suelo
            if (ratosDeVuelo.y > 0 && (!Rayo(hogar, out var bajo, out _, 300, 1) || hogar.y - bajo > Mathf.Max(alto * escala * 2, 2)) && !(agua == Agua.Flota && AguaEn(hogar) > hogar.y - 2))
            {
                vuelo = 4; // lo pusiste en el aire: empieza volando
                vuelaResta = Random.Range(ratosDeVuelo.x, ratosDeVuelo.y);
                velocidadActual = correr * escala;
                estado = Estado.Volar;
                return;
            }
            if (tipo == Tipo.Vuela || tipo == Tipo.Nada) { estado = tipo == Tipo.Vuela ? Estado.Volar : Estado.Nadar; quiere = andar; }
            else Pararse();
        }

        // Tamaño, tono y carácter propios.
        void SerUnoMismo()
        {
            if (variacion <= 0) return;
            var azar = (Random.value + Random.value + Random.value) / 1.5f - 1; // casi todos cerca de la media
            transform.localScale *= 1 + azar * 0.11f * Mathf.Min(variacion, 2);
            miedo *= Mathf.Pow(Random.Range(0.7f, 1.35f), variacion);
            ganasDeAndar = Mathf.Clamp(ganasDeAndar * Mathf.Pow(Random.Range(0.75f, 1.3f), variacion), 0, 1);
            var brio = Mathf.Pow(Random.Range(0.93f, 1.07f), variacion);
            andar *= brio;
            trotar *= brio;
            correr *= brio;
            curioso = Random.value < 0.25f * variacion;
            float luz = 1 - 0.045f * Random.Range(-1f, 3f) * variacion, calor = Random.Range(-0.035f, 0.035f) * variacion;
            var tono = new Color(luz * (1 + calor), luz, luz * (1 - calor), 1);
            if (animal != null) animal.Tenir(tono);
            else AureusAnimal.Tenir(gameObject, tono);
        }

        // ------------------------------------------------------------ órdenes

        public void IrA(Vector3 sitio, bool corriendo = false)
        {
            ruta.Clear();
            plan = null;
            destino = sitio;
            cola.Clear();
            if (tipo == Tipo.Suelo && ratosDeVuelo.y > 0)
            {
                if (vuelo == 2 || vuelo == 4) { vuelo = 2; fase = 0; return; }
                if (vuelo == 0 && (corriendo || enAlto || andar <= 0 || Llano(sitio - transform.position).magnitude > 20 || sitio.y - transform.position.y > Mathf.Max(alto * escala * 1.5f, 0.3f))) { Despegar(Ninguno, sitio); return; }
            }
            quiere = corriendo ? correr : andar;
            Cambiar(Estado.Ir);
        }

        public void Asustar(Vector3 deDonde)
        {
            if (!activo) return;
            peligroDe = deDonde;
            objetivo = null;
            resta = Random.Range(4f, 7f);
            if (estado == Estado.Huir) return;
            cola.Clear();
            atascos = 0;
            Asustado?.Invoke(deDonde);
            Cambiar(Estado.Huir);
        }

        public void Morir()
        {
            Poner("morir", 1);
            activo = false;
            Cambiar(Estado.Muerto);
        }

        // Si el juego pone un movimiento por su cuenta, el cerebro espera a que termine.
        void OtroMovimiento(string nombre)
        {
            if (mio || !activo) return;
            if (nombre == "morir") { activo = false; Cambiar(Estado.Muerto); return; }
            clip = nombre;
            pausa = Contiene(unaVez, nombre) ? Dura(nombre) : 6;
            velocidadActual = 0;
        }

        // ------------------------------------------------------------ cada cuadro

        void Update()
        {
            if (!activo || !listo || Time.deltaTime <= 0) return;
            // De lejos comprueba el terreno menos veces por segundo; entre medias sigue con la misma velocidad.
            junta += Time.deltaTime;
            if (junta < cada) { if (pausa <= 0) transform.position += inercia * Time.deltaTime; return; }
            var lejos = Lejania();
            var dt = Mathf.Min(junta, 0.25f);
            junta = 0;
            cada = lejos < 1 ? 0 : lejos < 3 ? 0.066f : 0.15f;
            if (estado == Estado.Quieto && velocidadActual <= 0 && fase <= 0 && vuelo == 0 && caida <= 0 && tipo != Tipo.Vuela && tipo != Tipo.Nada) cada = 0.15f;
            dp = Time.deltaTime;
            var de = transform.position;
            if (pausa > 0) { pausa -= dt; return; }
            if (caida > 0 && vuelo == 0 && tipo != Tipo.Vuela && tipo != Tipo.Nada)
            {
                velocidadActual = cada = 0;
                inercia = Vector3.zero;
                Asentar(dt); // hasta tocar suelo no hace nada más
                return;
            }
            hambre -= dt;
            sed -= dt;
            piensa -= dt;
            if (piensa <= 0)
            {
                piensa = estado == Estado.Huir || estado == Estado.Cazar || tipo == Tipo.Vuela || vuelo > 0 ? (lejos < 1 ? 0.2f : 0.45f) : lejos < 1 ? 0.3f : 0.8f;
                Mirar();
            }
            if (plan != null) SeguirPlan();
            switch (tipo)
            {
                case Tipo.Vuela: Volar(dt); break;
                case Tipo.Nada: Nadar(dt); break;
                case Tipo.Salta: Saltar(dt); break;
                case Tipo.Suelo: if (vuelo == 4) Volar(dt); else if (vuelo > 0) VueloCorto(dt); else if (saltitos) Saltar(dt); else Caminar(dt); break;
                default: Caminar(dt); break;
            }
            inercia = (transform.position - de) / dp;
            if (velocidadActual < 0.01f || inercia.magnitude > velocidadActual * 1.6f + Mathf.Abs(sube) + 0.2f) inercia = Vector3.zero;
            else if (cada > 0 && vuelo == 0 && (tipo == Tipo.Tierra || tipo == Tipo.Suelo || tipo == Tipo.Salta))
            {
                // Mientras no vuelva a mirar, sube o baja con la cuesta que tiene delante.
                var a = transform.position;
                inercia.y = 0;
                var b = ARas(a + inercia * cada);
                inercia.y = Mathf.Abs(b - a.y) < alto * escala * 2 + 0.5f ? (b - a.y) / cada : 0;
            }
        }

        float Lejania()
        {
            var cam = Camera.main;
            return cam == null ? 0 : Vector3.Distance(cam.transform.position, transform.position) / Mathf.Max(largo * escala * 18, 6);
        }

        // ------------------------------------------------------------ mirar y decidir

        void Mirar()
        {
            BuscarAguas();
            if (noche >= 0) esNoche = noche == 1;
            else esNoche = sol != null && (-sol.transform.forward.y < (esNoche ? 0.02f : -0.02f) || !sol.isActiveAndEnabled || sol.intensity < 0.05f);
            var temor = miedo * (Dormido() ? 0.45f : 1);
            BuscarJugadores();
            var aqui = transform.position;
            Vector3 amenaza = Ninguno, centro = Vector3.zero, asustaAmigo = Ninguno, alerta = Ninguno;
            float cerca = Lejisimos, dPresa = Lejisimos;
            Transform presa = null;
            var amigos = 0;
            foreach (var o in todos)
            {
                if (o == this || !o.activo || !o.listo) continue;
                var p = o.transform.position;
                var d = Vector3.Distance(aqui, p);
                if (d > 45) continue;
                if (Contiene(teme, o.especie))
                {
                    // Un cazador que corre asusta de más lejos que uno tumbado.
                    var alcance = (Mathf.Max(temor, 3 * largo) * escala + 3) * (o.estado == Estado.Cazar ? 1.3f : o.velocidadActual < 0.1f ? 0.6f : 0.9f);
                    if (d < alcance && d < cerca) { cerca = d; amenaza = p; }
                }
                else if (cazar && hambre <= 0 && d < dPresa && d < 30 && Contiene(presas, o.especie))
                    if (o.vuelo == 0 && (tipo == Tipo.Nada || Mathf.Abs(p.y - aqui.y) < 6) && !Hondo(p)) { dPresa = d; presa = o.transform; }
                if (manada > 0 && (o.especie == especie && sigueA.Length == 0 || Contiene(sigueA, o.especie)) && d < Mathf.Max(manada * 4, 12))
                {
                    centro += p;
                    amigos++;
                    if (o.estado == Estado.Huir && d < Mathf.Max(manada * 1.5f, 6)) asustaAmigo = o.peligroDe;
                }
            }
            foreach (var j in jugadores)
            {
                if (j == null || conJugador == Jugador.Ignorar) continue;
                var d = Vector3.Distance(aqui, j.position);
                if (conJugador == Jugador.Defenderse)
                {
                    if (d < miedo * 0.7f && estado != Estado.Cazar && aliento > 0.6f) { presa = j; dPresa = 0; }
                    else if (d < miedo * 1.6f) alerta = j.position;
                }
                else if (d < temor && d < cerca) { cerca = d; amenaza = j.position; }
                else if (d < temor * 1.8f) alerta = j.position;
            }
            foreach (var s in AureusSusto.Todos)
            {
                var d = Vector3.Distance(aqui, s.transform.position);
                if (d < Mathf.Max(miedo, 3) && d < cerca) { cerca = d; amenaza = s.transform.position; }
            }
            if (amenaza != Ninguno) { if (estado != Estado.Huir || ladoResta <= 0) Asustar(amenaza); }
            else if (asustaAmigo != Ninguno && estado != Estado.Huir) Asustar(asustaAmigo);
            else if (presa != null && estado != Estado.Huir && estado != Estado.Cazar && vuelo == 0)
            {
                objetivo = presa;
                resta = Random.Range(7f, 12f);
                cola.Clear();
                Cambiar(Estado.Cazar);
            }
            else if (alerta != Ninguno && (estado == Estado.Quieto || estado == Estado.Pasear) && tipo != Tipo.Vuela && tipo != Tipo.Nada)
            {
                destino = alerta;
                resta = 1.5f;
                Cambiar(Estado.Alerta);
            }
            if (amigos > 0) centro /= amigos;
            if (sigueA.Length > 0 && amigos > 0 && (estado == Estado.Quieto || estado == Estado.Pasear) && vuelo == 0)
            {
                var d = Vector3.Distance(aqui, centro);
                if (d > Mathf.Max(manada * 1.3f, largo * escala * 3))
                {
                    destino = centro + new Vector3(Random.Range(-0.4f, 0.4f), 0, Random.Range(-0.4f, 0.4f)) * manada;
                    quiere = andar * (d > manada * 3 ? 1.8f : 1.2f);
                    cola.Clear();
                    Cambiar(Estado.Pasear);
                }
            }
            else if (estado == Estado.Pasear && amigos > 0 && manada > 0 && tipo != Tipo.Nada)
                if (Vector3.Distance(aqui, centro) > manada && Vector3.Distance(destino, centro) > manada) destino = SitioCerca(centro, manada * 0.7f);
            if (tipo == Tipo.Tierra || tipo == Tipo.Salta || tipo == Tipo.Suelo && vuelo == 0) { if (Hondo(aqui)) SalirDelAgua(); else DecidirRumbo(); }
        }

        // Una madre con sus crías cerca no se va volando si nadie la asusta.
        bool ConCrias()
        {
            foreach (var o in todos) if (o.activo && o.listo && Contiene(o.sigueA, especie) && Vector3.Distance(o.transform.position, transform.position) < 12) return true;
            return false;
        }

        void Cambiar(Estado nuevo)
        {
            if (estado == nuevo) return;
            estado = nuevo;
            if (nuevo != Estado.Quieto && nuevo != Estado.Pasear && nuevo != Estado.Volar) alLlegar = null;
            encara = Vector3.zero;
            ladoResta = 0;
            ruta.Clear();
            plan = null;
            EstadoCambiado?.Invoke(nuevo);
        }

        void Pararse()
        {
            var ahi = alLlegar != null && destino != Ninguno && Llano(destino - transform.position).magnitude < largo * escala * 1.5f + 0.8f ? alLlegar : null;
            alLlegar = null;
            quiere = 0;
            destino = Ninguno;
            objetivo = null;
            Cambiar(Estado.Quieto);
            if (ahi != null) { cola.Clear(); Encolar(ahi.movimiento, ahi.segundos); encara = ahi.hacia; }
            else if (cola.Count == 0) QueHagoQuieto();
        }

        void Encolar(string c, float t) => cola.Add(new KeyValuePair<string, float>(c, t));

        // Elige a qué dedicar un rato, según lo que le gusta a su especie.
        void QueHagoQuieto()
        {
            cola.Clear();
            if (TocaDormir() && (actividad == 0 || Random.value < 0.6f))
            {
                var tumbado = duerme == "descansar" || duerme == "echarse";
                if (tumbado && Contiene(unaVez, "echarse")) Encolar("echarse", Dura("echarse"));
                Encolar(duerme, Random.Range(15f, 40f));
                if (tumbado && Contiene(unaVez, "levantarse")) Encolar("levantarse", Dura("levantarse"));
                return;
            }
            float total = 0;
            foreach (var c in calma) total += c.ganas;
            var r = Random.value * total;
            foreach (var c in calma)
            {
                r -= c.ganas;
                if (r > 0 || enAlto && c.movimiento == bebe) continue; // en una rama no hay nada que picotear
                var t = Random.Range(c.minimo, c.maximo);
                if (t <= 0) t = Dura(c.movimiento);
                var tumbado = c.movimiento == "descansar";
                if (tumbado && Contiene(unaVez, "echarse")) Encolar("echarse", Dura("echarse"));
                Encolar(c.movimiento, t);
                if (tumbado && Contiene(unaVez, "levantarse")) Encolar("levantarse", Dura("levantarse"));
                return;
            }
            Encolar("reposo", 4);
        }

        /// <summary>Es su hora de dormir.</summary>
        public bool TocaDormir() => diaYNoche && duerme != "" && actividad != 2 && esNoche == (actividad == 0);

        public bool Dormido() => estado == Estado.Quieto && cola.Count > 0 && cola[0].Key == duerme && TocaDormir();

        // Lo que no puede esperar: ir a beber. Devuelve si ha encontrado qué hacer.
        bool Necesidad()
        {
            if (sed > 0 || bebe == "" || TocaDormir()) return false;
            sed = Random.Range(25f, 50f); // si no encuentra agua, lo intenta más tarde
            if (!BuscarOrilla(out var orilla, out var hacia_)) return false;
            sed = Random.Range(90f, 240f);
            if (tipo == Tipo.Suelo && (enAlto || andar <= 0 || Llano(orilla - transform.position).magnitude > (saltitos ? 4 : 14))) Despegar(Ninguno, orilla);
            else { destino = orilla; quiere = andar; Cambiar(Estado.Pasear); }
            alLlegar = new Llegada { movimiento = bebe, segundos = Mathf.Max(Dura(bebe) * 2, 5), hacia = hacia_ };
            return true;
        }

        // El último sitio seco antes del agua más cercana, y hacia dónde está el agua.
        bool BuscarOrilla(out Vector3 orilla, out Vector3 dir)
        {
            orilla = dir = Vector3.zero;
            var aqui = transform.position;
            float lejos = territorio > 0 ? Mathf.Max(territorio * 1.3f, 12) : 60, cerca = lejos;
            Bounds? mejor = null;
            foreach (var w in aguas)
            {
                var d = Llano(w.ClosestPoint(new Vector3(aqui.x, w.center.y, aqui.z)) - aqui).magnitude;
                if (d < cerca) { cerca = d; mejor = w; }
            }
            if (mejor == null) return false;
            var caja = mejor.Value;
            for (var intento = 0; intento < 3; intento++)
            {
                var dentro = new Vector3(Mathf.Lerp(caja.min.x, caja.max.x, Random.Range(0.25f, 0.75f)), caja.max.y, Mathf.Lerp(caja.min.z, caja.max.z, Random.Range(0.25f, 0.75f)));
                dir = Llano(dentro - aqui).normalized;
                var paso = Mathf.Clamp(largo * escala * 0.4f, 0.25f, 1);
                var hasta = Mathf.Min(Llano(dentro - aqui).magnitude, lejos + 10);
                var hay = false;
                for (float d = 0; d < hasta; d += paso)
                {
                    var p = aqui + dir * d;
                    if (!Rayo(p + Vector3.up * 25, out var y, out var normal, 80)) break;
                    if (AguaEn(p) > y - 0.02f) { if (hay) return true; break; }
                    p.y = y;
                    if (normal.y > planoCuesta && !Hondo(p)) { orilla = p; hay = true; }
                }
            }
            return false;
        }

        // Busca un sitio al que ir: en su territorio, con suelo, seco y sin cuesta.
        void Pasear()
        {
            var aqui = transform.position;
            for (var i = 0; i < 10; i++)
            {
                var a = Random.Range(-1f, 1f) * (i < 5 ? 70 : 180);
                var d = Random.Range(0.15f, 0.6f) * Terreno(40);
                if (ratosDeVuelo.y > 0) d = Mathf.Min(d, Mathf.Max(andar, nado) * escala * 22); // para ir lejos, vuela
                var p = aqui + Girado(rumbo, a) * d;
                if (territorio > 0 && Llano(p - hogar).magnitude > territorio) p = hogar + Llano(p - hogar).normalized * territorio * Random.Range(0.2f, 0.8f);
                if (!SePuede(p)) continue;
                destino = p;
                quiere = trotar <= 0 || Random.value < 0.85f ? andar : trotar;
                Cambiar(Estado.Pasear);
                return;
            }
            QueHagoQuieto();
        }

        float Terreno(float siNo) => territorio > 0 ? territorio : siNo;

        // Ha acabado en agua honda: a la orilla más cercana.
        void SalirDelAgua()
        {
            var aqui = transform.position;
            foreach (var k in new[] { 1f, 2, 4, 8, 14, 22, 32 })
                for (var i = 0; i < Rumbos; i++)
                {
                    var p = aqui + Girado(Vector3.forward, 360f * i / Rumbos) * k;
                    if (!Suelo(p + Vector3.up * (alto * escala + 2), out var y, out _, 40) || Hondo(new Vector3(p.x, y, p.z))) continue;
                    destino = p + (p - aqui).normalized * largo * escala;
                    cola.Clear();
                    quiere = trotar > 0 ? trotar : Mathf.Max(andar, 0.3f);
                    hacia = Llano(p - aqui).normalized;
                    Cambiar(Estado.Ir);
                    return;
                }
        }

        Vector3 SitioCerca(Vector3 centro, float r)
        {
            for (var i = 0; i < 6; i++)
            {
                var p = centro + new Vector3(Random.Range(-r, r), 0, Random.Range(-r, r));
                if (SePuede(p)) return p;
            }
            return centro;
        }

        // Hacia dónde quiere ir, según lo que está haciendo.
        void DecidirRumbo()
        {
            var aqui = transform.position;
            var quiero = Vector3.zero;
            switch (estado)
            {
                case Estado.Huir:
                    quiero = Llano(aqui - peligroDe);
                    quiere = correr;
                    // Lejos de casa, la huida se va curvando de vuelta.
                    if (territorio > 0 && Llano(aqui - hogar).magnitude > territorio) quiero = quiero.normalized + Llano(hogar - aqui).normalized * 0.8f;
                    break;
                case Estado.Cazar: if (objetivo != null) { quiero = Llano(objetivo.position - aqui); quiere = correr; } break;
                case Estado.Alerta: case Estado.Quieto: return;
                default: if (destino != Ninguno) quiero = Llano(destino - aqui); break;
            }
            if (quiero.magnitude < 0.01f) return;
            quiero.Normalize();
            var r = Radio();
            var alcance = r * 3 + largo * escala * 0.6f + quiere * 1.1f;
            if (estado != Estado.Huir)
            {
                var meta = objetivo != null ? objetivo.position : destino;
                Rodear(aqui, quiero, Mathf.Min(alcance, Mathf.Max(Llano(meta - aqui).magnitude, r * 2)));
                return;
            }
            hacia = ladoResta <= 0 && Libre(aqui, quiero, alcance) > 0.98f ? quiero : MejorRumbo(aqui, quiero, alcance);
        }

        // Puntúa 16 direcciones: lo que le interesa cada una por lo despejada que está.
        Vector3 MejorRumbo(Vector3 aqui, Vector3 quiero, float alcance)
        {
            float mejor = -Lejisimos, nuevoLado = lado;
            var elegida = -rumbo;
            for (var i = 0; i < Rumbos; i++)
            {
                var dir = Girado(quiero, 360f * i / Rumbos);
                var interes = Vector3.Dot(dir, quiero) * 0.5f + 0.5f;
                float l = i == 0 || i == Rumbos / 2 ? 0 : i < Rumbos / 2 ? 1 : -1;
                if (ladoResta > 0 && l != 0 && l != lado) interes *= 0.35f; // sigue rodeando por el mismo lado
                var libre = Libre(aqui, dir, alcance);
                var nota = interes * libre * libre + Vector3.Dot(dir, rumbo) * 0.12f - (libre < 0.15f ? 2 : 0);
                if (nota <= mejor) continue;
                mejor = nota;
                elegida = dir;
                if (l != 0) nuevoLado = l;
            }
            lado = nuevoLado;
            if (ladoResta <= 0 && Vector3.Dot(elegida, quiero) < 0.9f) ladoResta = 2.5f;
            return elegida;
        }

        // Va recto a su meta. Si algo se lo impide, piensa una ruta que lo rodee y la sigue.
        void Rodear(Vector3 aqui, Vector3 quiero, float alcance)
        {
            var meta = objetivo != null && estado == Estado.Cazar ? objetivo.position : destino;
            var falta = Llano(meta - aqui).magnitude;
            if (ruta.Count > 0 && Llano(meta - rutaMeta).magnitude > Mathf.Max(3, falta * 0.3f)) ruta.Clear(); // la presa se ha movido
            if (ruta.Count == 0)
            {
                if (Libre(aqui, quiero, alcance) > 0.98f) { hacia = quiero; plan = null; return; }
                if (plan == null) EmpezarPlan(aqui, meta);
                hacia = MejorRumbo(aqui, quiero, alcance); // mientras lo piensa, tantea
                return;
            }
            var llega = Mathf.Max(Radio() * 1.5f, largo * escala * 0.4f);
            while (ruta.Count > 1 && Llano(ruta[0] - aqui).magnitude < llega) ruta.RemoveAt(0);
            // Salta a la parte más lejana de la ruta que ya tenga a la vista.
            for (var k = Mathf.Min(ruta.Count - 1, 4); k > 0; k--)
            {
                var v = Llano(ruta[k] - aqui);
                if (Libre(aqui, v.normalized, v.magnitude) <= 0.98f) continue;
                ruta.RemoveRange(0, k);
                break;
            }
            var paso = Llano(ruta[0] - aqui);
            if (paso.magnitude < llega)
            {
                ruta.Clear();
                if (rutaCorta) { rutaCorta = false; hambre = Mathf.Max(hambre, 20); Pararse(); } // hasta aquí se podía llegar
                return;
            }
            var dir = paso.normalized;
            hacia = Libre(aqui, dir, Mathf.Min(paso.magnitude, alcance)) > 0.98f ? dir : MejorRumbo(aqui, dir, Mathf.Min(alcance, Mathf.Max(paso.magnitude, Radio() * 3)));
        }

        // Busca un camino (A*) por una cuadrícula que va mirando solo por donde pasa.
        void EmpezarPlan(Vector3 aqui, Vector3 meta)
        {
            var d = Llano(meta - aqui).magnitude;
            plan = new Plan { origen = aqui, meta = meta, c = Mathf.Clamp(d / 16, Mathf.Max(Radio() * 1.8f, largo * escala * 0.35f), Mathf.Max(Radio() * 4, 2.5f)), mejorD = d };
            plan.g[Vector2Int.zero] = 0;
            plan.y[Vector2Int.zero] = aqui.y;
            plan.Meter(d, Vector2Int.zero);
        }

        void SeguirPlan()
        {
            var p = plan;
            for (var vez = 0; vez < 14; vez++) // unas pocas casillas por cuadro
            {
                if (p.abiertas.Count == 0 || p.vistas > 900) { AcabarPlan(p.mejor, true); return; }
                var k = p.abiertas[p.abiertas.Count - 1].Value;
                p.abiertas.RemoveAt(p.abiertas.Count - 1);
                if (!p.hechas.Add(k)) continue;
                p.vistas++;
                var aqui = p.En(k);
                var v = Llano(p.meta - aqui);
                var d = v.magnitude;
                if (d < p.mejorD) { p.mejorD = d; p.mejor = k; }
                if (d < p.c * 1.5f && (d < 0.05f || Libre(aqui, v.normalized, d) > 0.98f)) { AcabarPlan(k, false); return; }
                for (var dx = -1; dx <= 1; dx++)
                    for (var dz = -1; dz <= 1; dz++)
                    {
                        var n = k + new Vector2Int(dx, dz);
                        if (n == k || p.hechas.Contains(n)) continue;
                        var tramo = p.c * (dx != 0 && dz != 0 ? 1.414f : 1);
                        var g = p.g[k] + tramo;
                        if (p.g.TryGetValue(n, out var ya) && ya <= g) continue;
                        if (Libre(aqui, new Vector3(dx, 0, dz).normalized, tramo) < 0.98f) continue;
                        p.g[n] = g;
                        p.de[n] = k;
                        p.y[n] = finY;
                        p.Meter(g + Llano(p.meta - p.En(n)).magnitude * 1.1f, n);
                    }
            }
        }

        void AcabarPlan(Vector2Int k, bool corta)
        {
            var p = plan;
            plan = null;
            ruta = new List<Vector3>();
            if (!corta) ruta.Add(p.meta);
            while (k != Vector2Int.zero) { ruta.Insert(0, p.En(k)); k = p.de[k]; }
            rutaMeta = p.meta;
            rutaCorta = corta;
            if (ruta.Count > 0) return;
            hambre = Mathf.Max(hambre, 20); // encerrado: por ahí no hay nada que hacer
            Pararse();
        }

        // De 0 (tapado) a 1 (libre): cuánto se puede avanzar en esa dirección.
        float Libre(Vector3 desde, Vector3 dir, float d)
        {
            var enAgua = Hondo(desde);
            var n = Mathf.Clamp(Mathf.CeilToInt(d / Mathf.Max(largo * escala * 0.8f, 0.8f)), 1, 12);
            var tramo = d / n;
            var sube = Mathf.Max(tramo * Mathf.Tan(cuestaMaxima * Mathf.Deg2Rad), Escalon());
            var a = desde;
            finY = desde.y;
            for (var k = 0; k < n; k++)
            {
                var hecho = (float)k / n;
                var b = new Vector3(desde.x + dir.x * tramo * (k + 1), a.y, desde.z + dir.z * tramo * (k + 1));
                if (!Suelo(b, out var y, out var normal)) { if (haySuelo) return hecho; }
                else
                {
                    b.y = y;
                    if (Mathf.Abs(b.y - a.y) > sube || normal.y < planoCuesta) return hecho;
                }
                if (!enAgua && Hondo(b)) return hecho;
                var golpe = Barrer(a, b - a, Radio());
                if (golpe < 1) return hecho + golpe / n;
                a = b;
            }
            finY = a.y;
            return 1;
        }

        // ------------------------------------------------------------ moverse por el suelo

        void Caminar(float dt)
        {
            resta -= dt;
            ladoResta -= dt;
            var aqui = transform.position;
            switch (estado)
            {
                case Estado.Quieto:
                    quiere = 0;
                    if (encara != Vector3.zero) Girar(encara, dt, 1.8f);
                    if (cola.Count == 0)
                    {
                        if (Necesidad()) { }
                        else if (TocaDormir() && (actividad == 0 || Random.value < 0.6f)) QueHagoQuieto();
                        else if (enAlto) { if (Random.value < 0.45f) Despegar(Ninguno); else QueHagoQuieto(); }
                        else if (Random.value < ganasDeAndar) Pasear();
                        else if (tipo == Tipo.Suelo && Random.value < (ratosDeVuelo.y > 0 ? 0.4f : 0.14f) && !ConCrias()) Despegar(Ninguno);
                        else QueHagoQuieto();
                    }
                    else if (velocidadActual < 0.05f)
                    {
                        if (flota && Tiene("nadar")) Poner("nadar", 0.45f); // quieto en el agua: patalea despacio para mantenerse
                        else Poner(cola[0].Key, 1);
                        Gastar(dt);
                    }
                    break;
                case Estado.Alerta:
                    quiere = 0;
                    Girar(Llano(destino - aqui), dt, 1.5f);
                    Poner(Tiene("alerta") && !Contiene(unaVez, "alerta") ? "alerta" : Tiene("mirar") ? "mirar" : Tiene("acechar") ? "acechar" : "reposo", 1);
                    if (resta > 0) break;
                    if (curioso && conJugador == Jugador.Huir && andar > 0 && !enAlto && Random.value < 0.4f)
                    {
                        destino += Llano(aqui - destino).normalized * miedo * 1.3f; // le puede la curiosidad: se acerca un poco
                        quiere = andar;
                        Cambiar(Estado.Pasear);
                    }
                    else Pararse();
                    break;
                case Estado.Huir:
                    if (tipo == Tipo.Suelo) { Despegar(peligroDe); return; }
                    if (resta <= 0 || Cansado(dt, 0.045f)) Pararse();
                    break;
                case Estado.Cazar: Perseguir(dt); break;
                default: if (destino == Ninguno || Llano(destino - aqui).magnitude < Mathf.Max(largo * escala * 0.5f, 0.15f)) Pararse(); break;
            }
            if (estado != Estado.Huir && estado != Estado.Cazar) aliento = Mathf.Min(aliento + dt * 0.05f, 1);
            Avanzar(dt);
        }

        void Gastar(float dt)
        {
            var c = cola[0];
            if (c.Value - dt <= 0) cola.RemoveAt(0);
            else cola[0] = new KeyValuePair<string, float>(c.Key, c.Value - dt);
        }

        bool Cansado(float dt, float gasto) => (aliento -= dt * gasto) <= 0;

        void Perseguir(float dt)
        {
            if (objetivo == null) { Pararse(); return; }
            var v = Llano(objetivo.position - transform.position);
            if (v.magnitude < largo * escala * 0.75f + 0.35f)
            {
                string golpe = null;
                foreach (var c in new[] { "morder", "atacar", "zarpazo", "embestir" }) if (Tiene(c) && (golpe == null || Random.value < 0.4f)) golpe = c;
                var aQuien = objetivo;
                hambre = Random.Range(50f, 110f);
                aliento = Mathf.Min(aliento, 0.55f);
                velocidadActual = 0;
                if (v.magnitude > 0.01f) rumbo = v.normalized;
                Pararse();
                if (golpe != null) { cola.Clear(); Encolar(golpe, Dura(golpe)); Encolar("reposo", 3); }
                Ataco?.Invoke(aQuien);
            }
            else if (resta <= 0 || Cansado(dt, 0.06f)) { hambre = Random.Range(25f, 60f); Pararse(); } // se le ha escapado
        }

        void Avanzar(float dt)
        {
            var aqui = transform.position;
            var meta = quiere * escala;
            if (flota && nado > 0 && meta > 0) meta = nado * escala * (estado == Estado.Huir ? 1.7f : sigueA.Length > 0 ? Mathf.Max(quiere / Mathf.Max(andar, 0.01f), 1) : 1);
            if (meta > 0)
            {
                Girar(hacia, dt, 1.6f + 2.2f / Mathf.Max(largo * escala, 0.4f));
                meta *= Mathf.Clamp(Vector3.Dot(rumbo, hacia) * 1.2f, 0.12f, 1); // frena para girar
            }
            velocidadActual = Mathf.MoveTowards(velocidadActual, meta, dt * Mathf.Max(correr * escala * 0.9f, 1));
            if (velocidadActual > 0.01f)
            {
                var nuevo = PasoSeguro(aqui, rumbo * velocidadActual * dp);
                VigilarAtasco(dt);
                transform.position = nuevo;
            }
            Asentar(dt);
            if (velocidadActual > 0.02f * Mathf.Max(andar, 0.05f)) PonerMarcha();
        }

        // Última comprobación antes de dar el paso: nunca entra en una pared ni en el agua.
        Vector3 PasoSeguro(Vector3 aqui, Vector3 paso)
        {
            var r = Radio();
            for (var intento = 0; intento < 2; intento++)
            {
                if (Barrer(aqui, paso.normalized * (paso.magnitude + r * 0.25f + velocidadActual * cada * 1.2f), r) >= 1) break;
                if (intento == 1) { velocidadActual *= 0.5f; return aqui; }
                var n = Llano(choque);
                if (n.magnitude < 0.05f) return aqui;
                paso = Vector3.ProjectOnPlane(paso, n.normalized); // se desliza a lo largo de la pared
                if (paso.magnitude < 0.0005f) return aqui;
            }
            var p = aqui + paso + rumbo * velocidadActual * cada * 1.2f;
            var suelo = Suelo(p, out var y, out _);
            if (Hondo(p) && !Hondo(aqui) || !suelo && haySuelo || suelo && aqui.y - y > Mathf.Max(alto * escala * 1.2f, 0.3f) + Llano(p - aqui).magnitude * 1.5f)
            {
                velocidadActual *= 0.5f; // agua, un barranco o el borde de un tejado
                return aqui;
            }
            return aqui + paso;
        }

        // Si lleva un rato sin avanzar, cambia de idea.
        void VigilarAtasco(float dt)
        {
            atasco += dt;
            if (atasco < 1.6f) return;
            if (Llano(transform.position - antes).magnitude < Mathf.Max(velocidadActual, andar * escala) * atasco * 0.2f)
            {
                atascos++;
                lado = lado != 0 ? -lado : 1;
                ladoResta = 3;
                ruta.Clear(); // vuelve a pensar el camino
                plan = null;
                if (atascos >= 4 || estado == Estado.Huir) { atascos = 0; RumboLibre(); }
            }
            else atascos = 0;
            antes = transform.position;
            atasco = 0;
        }

        // Da la vuelta hacia donde haya más sitio.
        void RumboLibre()
        {
            var aqui = transform.position;
            float mejor = -1, d = Mathf.Max(largo * escala * 4, 1);
            for (var i = 0; i < Rumbos; i++)
            {
                var dir = Girado(rumbo, 360f * i / Rumbos);
                var l = Libre(aqui, dir, d) + Random.value * 0.15f - Vector3.Dot(dir, rumbo) * 0.1f;
                if (l <= mejor) continue;
                mejor = l;
                destino = aqui + dir * d * Mathf.Clamp(l, 0.3f, 1);
            }
            ladoResta = 0;
            if (estado == Estado.Huir) { peligroDe = aqui - (destino - aqui).normalized * 8; return; } // arrinconado: escapa por donde haya hueco
            if (estado == Estado.Cazar) hambre = 20;
            quiere = andar;
            var a = destino;
            Cambiar(Estado.Pasear);
            destino = a;
        }

        void Girar(Vector3 v, float dt, float rapidez)
        {
            if (v.magnitude < 0.001f) return;
            var a = Vector3.SignedAngle(rumbo, v, Vector3.up);
            var tope = rapidez * dt * Mathf.Rad2Deg;
            rumbo = Girado(rumbo, Mathf.Clamp(a, -tope, tope)).normalized;
        }

        // Altura a la que van los pies en ese sitio.
        float ARas(Vector3 p) => Suelo(p, out var y, out _, agua == Agua.Flota ? 60 : 0, 1) ? y : p.y;

        // Pone los pies en el suelo y el cuerpo según la cuesta.
        void Asentar(float dt)
        {
            var p = transform.position;
            var w = agua == Agua.Flota ? AguaEn(p) : -Lejisimos;
            var hay = Rayo(p, out var y, out var normal, w > -Lejisimos ? 60 : 0, w > -Lejisimos ? 1 : 0);
            if (!hay && haySuelo) hay = Rayo(p, out y, out normal, 300, 1); // está en el aire: cae
            flota = false;
            if (hay) haySuelo = true;
            if (w > -Lejisimos && (!hay || w - Calado() > y)) { y = w - Calado(); normal = Vector3.up; flota = true; hay = true; }
            if (hay)
            {
                if (p.y - y > alto * escala * 0.8f + 0.3f)
                {
                    caida = Mathf.Min(caida + 9.8f * dt, 30);
                    p.y = Mathf.Max(y, p.y - caida * dt);
                }
                else
                {
                    caida = 0;
                    p.y = Mathf.Lerp(p.y, y, Mathf.Max(1 - Mathf.Exp(-14 * dt), cada > 0 ? 1 : velocidadActual * dt * 1.5f));
                }
            }
            else caida = 0;
            if (!hay || normal.y < 0.7f || enAlto) normal = Vector3.up;
            arriba = Vector3.Lerp(arriba, normal, 1 - Mathf.Exp(-6 * dt)).normalized;
            Colocar(p, rumbo, arriba);
        }

        void Colocar(Vector3 p, Vector3 frente, Vector3 alza)
        {
            transform.position = p;
            transform.rotation = Quaternion.LookRotation(Vector3.ProjectOnPlane(frente, alza), alza);
        }

        // ------------------------------------------------------------ ranas y pajaritos: a saltos

        void Saltar(float dt)
        {
            resta -= dt;
            ladoResta -= dt;
            var dura = Mathf.Max(Dura("saltar"), 0.3f);
            if (fase > 0)
            {
                fase += dt;
                var t = fase / dura;
                if (t > 0.22f && t < 0.68f) // en el aire
                {
                    velocidadActual = (quiere > 0 ? quiere : andar) * escala / 0.46f;
                    transform.position = PasoSeguro(transform.position, rumbo * velocidadActual * dp);
                }
                else velocidadActual = 0;
                if (t >= 1) { fase = 0; restaSalto = estado == Estado.Huir ? 0.02f : saltitos ? Random.Range(0.1f, 0.7f) : Random.Range(0.4f, 2.2f); }
            }
            else if (estado == Estado.Quieto || estado == Estado.Alerta)
            {
                velocidadActual = 0;
                if (estado == Estado.Alerta) { Poner(Tiene("mirar") ? "mirar" : "reposo", 1); if (resta <= 0) Pararse(); }
                else if (cola.Count == 0)
                {
                    if (Necesidad()) return;
                    if (TocaDormir()) { QueHagoQuieto(); return; }
                    if (tipo == Tipo.Suelo && Random.value < (enAlto ? 0.5f : 0.18f)) { Despegar(Ninguno); return; }
                    if (Random.value < ganasDeAndar && !enAlto)
                    {
                        Pasear();
                        if (destino != Ninguno) destino = transform.position + Vector3.ClampMagnitude(destino - transform.position, alto * escala * 22);
                    }
                    else QueHagoQuieto();
                }
                else
                {
                    if (encara != Vector3.zero) Girar(encara, dt, 3);
                    Poner(cola[0].Key, 1);
                    Gastar(dt);
                }
            }
            else
            {
                if (estado == Estado.Huir && tipo == Tipo.Suelo) { Despegar(peligroDe); return; }
                restaSalto -= dt;
                Girar(hacia, dt, 9);
                if (estado == Estado.Huir ? resta <= 0 : destino == Ninguno || Llano(destino - transform.position).magnitude < andar * escala * 0.6f) Pararse();
                else if (restaSalto <= 0 && Vector3.Dot(rumbo, hacia) > 0.7f)
                {
                    fase = 0.001f;
                    quiere = estado == Estado.Huir && tipo == Tipo.Salta ? correr : andar;
                    VigilarAtasco(dura);
                    Poner("saltar", 1, true);
                }
                else Poner("reposo", 1);
            }
            Asentar(dt);
        }

        // ------------------------------------------------------------ aves que viven en el suelo: vuelos cortos

        void Despegar(Vector3 de) => Despegar(de, Ninguno);

        void Despegar(Vector3 de, Vector3 a)
        {
            var largoRato = ratosDeVuelo.y > 0 && a == Ninguno;
            if (a == Ninguno) a = BuscarPercha(de);
            if (a == Ninguno)
            {
                if (!largoRato) { Pararse(); return; }
                a = hogar;
            }
            var llegada = alLlegar;
            Cambiar(Estado.Volar);
            alLlegar = llegada;
            destino = a;
            vuelo = 1;
            fase = 0;
            atasco = 0;
            vuelaResta = largoRato ? Random.Range(ratosDeVuelo.x, ratosDeVuelo.y) : 0;
            cola.Clear();
            Poner(Tiene("despegar") ? "despegar" : "volar", 1, true);
        }

        // Un sitio donde posarse: una copa, un tejado, un poste, el suelo o, si flota, el agua.
        Vector3 BuscarPercha(Vector3 de)
        {
            var aqui = transform.position;
            var lejos = Mathf.Min(Terreno(40), 45);
            var sitios = new List<Vector3>();
            if (percha > 0)
                foreach (var c in tapas)
                {
                    if (c == null || (capasObstaculos & 1 << c.gameObject.layer) == 0) continue;
                    var b = c.bounds;
                    if (Llano(b.center - hogar).magnitude > lejos) continue;
                    var fuera = Mathf.Max(b.size.x, b.size.z) < 5 ? 0 : 0.42f;
                    sitios.Add(new Vector3(b.center.x + b.size.x * Random.Range(-fuera, fuera), b.max.y, b.center.z + b.size.z * Random.Range(-fuera, fuera)));
                }
            while (sitios.Count > 14) sitios.RemoveAt(Mathf.Min((int)(Random.value * sitios.Count), sitios.Count - 1));
            var altos = sitios.Count;
            for (var i = percha == 0 || altos == 0 ? 12 : 5; i > 0; i--) sitios.Add(hogar + new Vector3(Random.Range(-0.8f, 0.8f), 0, Random.Range(-0.8f, 0.8f)) * lejos);
            var buenos = new List<KeyValuePair<float, Vector3>>();
            for (var i = 0; i < sitios.Count; i++)
            {
                var p = sitios[i];
                var alta = i < altos;
                if (Rayo(p + Vector3.up * (alta ? 3 : 40), out var y, out var normal, 100)) { p.y = y; if (normal.y < (alta ? 0.6f : 0.85f)) continue; }
                else if (haySuelo) continue;
                if (agua == Agua.Flota) p.y = Mathf.Max(p.y, AguaEn(p) - Calado());
                else if (AguaEn(p) > p.y - 0.05f) continue;
                var d = Vector3.Distance(p, aqui);
                if (d < Mathf.Max(largo * escala * 6, 1.5f)) continue;
                var n = Mathf.Min(d, 25) * 0.4f + Random.value * 10 + (percha == 2 && alta ? 25 : 0) + (de != Ninguno ? Vector3.Distance(p, de) * 2 : 0);
                foreach (var j in jugadores) if (j != null && Vector3.Distance(p, j.position) < miedo * 2.5f) n -= 60;
                foreach (var x in AureusSusto.Todos) if (Vector3.Distance(p, x.transform.position) < miedo * 2.5f) n -= 60;
                buenos.Add(new KeyValuePair<float, Vector3>(n, p));
            }
            // Solo se mira quién hay cerca en los mejores.
            buenos.Sort((x, y) => y.Key.CompareTo(x.Key));
            var mejor = Ninguno;
            var nota = -Lejisimos;
            for (var i = 0; i < Mathf.Min(buenos.Count, 5); i++)
            {
                var n = buenos[i].Key;
                var p = buenos[i].Value;
                var ocupado = false;
                foreach (var o in todos)
                {
                    if (o == this || !o.listo) continue;
                    float d = Vector3.Distance(p, o.transform.position), hueco = (largo + o.largo) * escala * 0.6f;
                    ocupado |= d < hueco || (o.vuelo == 2 || o.vuelo == 3) && Vector3.Distance(p, o.destino) < hueco;
                    if (manada > 0 && o.especie == especie && o.vuelo == 0 && d < manada * 1.5f) n += 5;
                    else if (d < 15 && Contiene(teme, o.especie)) n -= 40;
                }
                if (n > nota && !ocupado) { nota = n; mejor = p; }
            }
            return mejor;
        }

        // Posado en algo estrecho no se puede andar.
        void MirarPercha()
        {
            enAlto = false;
            if (ratosDeVuelo.y <= 0) return;
            var aqui = transform.position;
            var r = Mathf.Max(largo * escala * 0.7f, 0.35f);
            foreach (var v in new[] { Vector3.right * r, Vector3.forward * r }) // en una cuesta, lo que baja por un lado sube por el otro
                enAlto |= !(Suelo(aqui + v, out var a, out _) && Suelo(aqui - v, out var b, out _) && Mathf.Abs((a + b) * 0.5f - aqui.y) < Mathf.Max(r * 0.12f, 0.05f));
        }

        void VueloCorto(float dt)
        {
            fase += dt;
            var aqui = transform.position;
            var falta = Llano(destino - aqui);
            float d = falta.magnitude, v = velocidadActual, rapido = correr * escala;
            switch (vuelo)
            {
                case 1:
                    v = Mathf.MoveTowards(v, rapido * 0.6f, dt * rapido);
                    Girar(falta, dt, 3);
                    sube = Mathf.MoveTowards(sube, rapido * 0.35f, dt * rapido * 0.6f);
                    if (fase > (Tiene("despegar") ? Dura("despegar") : 0.8f)) 
                    {
                        fase = 0;
                        if (vuelaResta > 0) { vuelo = 4; destino = Ninguno; aletea = 1.5f; } // un buen rato en el aire antes de volver a posarse
                        else vuelo = 2;
                        Poner("volar", 1);
                    }
                    break;
                case 2:
                    v = Mathf.MoveTowards(v, rapido * Mathf.Clamp(d / (rapido * 1.2f), 0.35f, 1), dt * rapido);
                    var meta = d < rapido * 1.6f ? Mathf.Max(destino.y + d * 0.45f, Techo(aqui, rumbo, d * 0.7f) + alto * escala) : Techo(aqui, rumbo, rapido * 1.6f) + crucero;
                    Girar(Llano(EsquivarEnElAire(falta.normalized, rapido * 1.2f, dt)), dt, 2.6f);
                    sube = Mathf.MoveTowards(sube, Mathf.Clamp((meta - aqui.y) * 1.2f, -v * 0.6f, v * 0.6f), dt * rapido);
                    var frena = Mathf.Max(Tiene("aterrizar") ? Dura("aterrizar") : 0.8f, 0.5f);
                    var cerca = d < Mathf.Max(v * frena * 0.62f, 0.4f) && aqui.y - destino.y < Mathf.Max(v * frena, 1) && aqui.y > destino.y - 0.3f;
                    // Si hay una valla o una esquina en medio de la bajada, no aterriza por ahí.
                    var tapado = cerca && !Despejado(aqui, destino + Vector3.up * (Radio() * 1.3f + 0.1f) - aqui);
                    if (cerca && !tapado)
                    {
                        vuelo = 3;
                        fase = 0;
                        p0 = aqui;
                        v0 = rumbo * v + Vector3.up * sube;
                        destino.y = Pies(destino, destino.y);
                        if (Tiene("aterrizar")) Poner("aterrizar", 1, true);
                    }
                    else if (fase > 25 || tapado && fase > 8)
                    {
                        alLlegar = null;
                        destino = ratosDeVuelo.y > 0 ? BuscarPercha(Ninguno) : hogar;
                        if (destino == Ninguno) destino = hogar;
                        fase = 0;
                    }
                    break;
                case 3:
                    // Frena en el aire y acaba justo con los pies en su sitio.
                    var dura = Mathf.Max(Tiene("aterrizar") ? Dura("aterrizar") : 0.8f, 0.5f);
                    var t = Mathf.Min(fase / (dura * 0.62f), 1);
                    var p = Vector3.Lerp(p0, destino, t * t * (3 - 2 * t)) + v0 * (dura * 0.62f) * t * (1 - t) * (1 - t);
                    p.y = Mathf.Max(p.y, destino.y);
                    velocidadActual = t < 1 ? (p - aqui).magnitude / Mathf.Max(dt, 0.001f) : 0;
                    sube = 0;
                    Girar(Llano(v0), dt, 3);
                    Colocar(p, rumbo, Vector3.up);
                    if (fase < dura) return;
                    vuelo = 0;
                    fase = velocidadActual = 0;
                    if (Hondo(p)) { Despegar(Ninguno); return; }
                    MirarPercha();
                    Pararse();
                    return;
            }
            velocidadActual = v;
            var paso = (rumbo * v + Vector3.up * sube) * dp;
            var r = Radio();
            var margen = r + v * cada * 1.2f;
            if (Barrer(aqui, paso.normalized * (paso.magnitude + margen), r, true) < 1)
            {
                paso = Vector3.up * Mathf.Max(v, 1) * dp * 0.7f; // algo delante: sube
                if (Barrer(aqui, paso.normalized * (paso.magnitude + margen), r, true) < 1)
                {
                    atasco += dt;
                    paso = atasco > 0.8f ? Vector3.up * Mathf.Max(v, 1) * dp * 0.5f : Vector3.zero;
                    rumbo = Girado(rumbo, 140 * dt);
                }
            }
            else atasco = 0;
            var inclina = Mathf.Clamp(sube / Mathf.Max(v, 0.5f), -0.5f, 0.5f) * 0.6f;
            Colocar(aqui + paso, rumbo, (Vector3.up - rumbo * inclina).normalized);
        }

        // Altura a la que pone los pies en ese sitio.
        float Pies(Vector3 p, float siNo)
        {
            var hay = Rayo(p, out var y, out _, 60);
            if (!hay) y = siNo;
            var w = agua == Agua.Flota ? AguaEn(p) : -Lejisimos;
            return w <= -Lejisimos ? y : hay ? Mathf.Max(y, w - Calado()) : w - Calado();
        }

        // ------------------------------------------------------------ volar

        void Volar(float dt)
        {
            var aqui = transform.position;
            resta -= dt;
            if (estado == Estado.Huir && resta <= 0 || estado == Estado.Cazar || estado == Estado.Alerta) Cambiar(Estado.Volar);
            float normal = tipo == Tipo.Suelo ? correr : andar, deprisa = tipo == Tipo.Suelo ? correr * 1.35f : correr;
            if (tipo == Tipo.Suelo)
            {
                vuelaResta -= dt * (TocaDormir() ? 4 : 1);
                if (vuelaResta <= 0 && estado != Estado.Huir)
                {
                    Vector3 orilla = Ninguno, hacia_ = Vector3.zero;
                    var bebera = sed <= 0 && bebe != "" && !TocaDormir() && BuscarOrilla(out orilla, out hacia_);
                    var sitio = bebera ? orilla : BuscarPercha(Ninguno);
                    if (sitio == Ninguno) vuelaResta = 4;
                    else
                    {
                        if (bebera) { sed = Random.Range(90f, 240f); alLlegar = new Llegada { movimiento = bebe, segundos = Mathf.Max(Dura(bebe) * 2, 5), hacia = hacia_ }; }
                        destino = sitio;
                        vuelo = 2;
                        fase = 0;
                        Poner("volar", 1);
                        return;
                    }
                }
            }
            if (destino == Ninguno || fase <= 0 || Llano(destino - aqui).magnitude < Mathf.Max(normal * escala * 1.2f, 1))
            {
                destino = hogar + new Vector3(Random.Range(-1f, 1f), 0, Random.Range(-1f, 1f)) * Terreno(60);
                fase = Random.Range(6f, 16f);
                ladeoMeta = planea && Random.value < 0.55f ? (Random.value < 0.5f ? -1 : 1) * Random.Range(0.18f, 0.34f) : 0; // planea en círculos
            }
            fase -= dt;
            var quiero = Llano(destino - aqui).normalized;
            if (estado == Estado.Huir) quiero = Llano(aqui - peligroDe).normalized;
            else if (ladeoMeta != 0 && Llano(aqui - hogar).magnitude < Terreno(60)) quiero = Girado(rumbo, ladeoMeta * 115);
            if (manada > 0) quiero = (quiero + Grupo() * 0.8f).normalized;
            var v = (estado == Estado.Huir ? deprisa : normal) * escala;
            velocidadActual = Mathf.MoveTowards(velocidadActual, v, dt * v);
            var libre = EsquivarEnElAire(quiero, velocidadActual * 2 + Radio() * 4, dt);
            var previo = rumbo;
            Girar(Llano(libre), dt, Vector3.Dot(libre, quiero) > 0.95f ? 0.55f + 5 / Mathf.Max(velocidadActual, 2) : 2.4f);
            var gira = Vector3.SignedAngle(previo, rumbo, Vector3.up) * Mathf.Deg2Rad / Mathf.Max(dt, 0.001f);
            ladeo = Mathf.Lerp(ladeo, Mathf.Clamp(-gira * velocidadActual * 0.09f, -0.85f, 0.85f), 1 - Mathf.Exp(-3 * dt));
            var techo = Techo(aqui, rumbo, velocidadActual * 2.2f);
            var meta = techo + crucero * (0.75f + 0.35f * Mathf.Sin(Mathf.Abs(GetInstanceID()) % 97 + Time.time * 0.09f));
            sube = Mathf.MoveTowards(sube, Mathf.Clamp((meta - aqui.y) * 0.5f, -velocidadActual * 0.35f, velocidadActual * 0.45f), dt * velocidadActual * 0.5f);
            if (aqui.y < techo + Radio() * 2) sube = Mathf.Max(sube, velocidadActual * 0.45f);
            var paso = (rumbo * velocidadActual + Vector3.up * sube) * dp;
            var margen = Radio() + velocidadActual * cada * 1.2f;
            if (Barrer(aqui, paso.normalized * (paso.magnitude + margen), Radio(), true) < 1)
            {
                paso = Vector3.up * velocidadActual * 0.5f * dp;
                rumbo = Girado(rumbo, (lado >= 0 ? 115 : -115) * dt);
                if (Barrer(aqui, paso.normalized * (paso.magnitude + margen), Radio(), true) < 1)
                {
                    atasco += dt;
                    if (atasco <= 0.8f) paso = Vector3.zero; // si sigue enredada en un árbol, sale hacia arriba
                }
            }
            else atasco = 0;
            var cuesta = Mathf.Clamp(sube / Mathf.Max(velocidadActual, 1), -0.5f, 0.5f);
            Colocar(aqui + paso, (rumbo + Vector3.up * cuesta).normalized, Quaternion.AngleAxis(ladeo * Mathf.Rad2Deg, rumbo) * Vector3.up);
            // Aletea para subir o ir deprisa; si no, planea.
            aletea -= dt;
            if (aletea > 0) return;
            var esfuerzo = sube > velocidadActual * 0.06f || estado == Estado.Huir || !planea && Random.value < 0.75f || Random.value < 0.25f;
            aletea = esfuerzo ? Random.Range(1.2f, 3f) : planea ? Random.Range(2f, 7f) : Random.Range(0.6f, 1.4f);
            Poner(esfuerzo ? "aletear" : "planear", estado == Estado.Huir ? 1.25f : 1);
        }

        Vector3 EsquivarEnElAire(Vector3 quiero, float d, float dt)
        {
            if (quiero.magnitude < 0.01f) return rumbo;
            var aqui = transform.position;
            desvioResta -= dt;
            if (Despejado(aqui, rumbo * d)) return desvioResta > 0 ? desvio : quiero;
            foreach (var a in new[] { 23f, 46, 69, 97, 132 })
                for (var k = 0; k < 2; k++)
                {
                    var s = (lado >= 0 ? 1 : -1) * (k == 0 ? 1 : -1);
                    var dir = Girado(rumbo, a * s);
                    if (!Despejado(aqui, dir * d)) continue;
                    lado = s;
                    desvio = dir;
                    desvioResta = 0.5f;
                    return dir;
                }
            return -rumbo;
        }

        // Tres rayos (centro y puntas de las alas): más barato que barrer una bola tan lejos.
        bool Despejado(Vector3 desde, Vector3 recorrido)
        {
            var d = recorrido.magnitude;
            var dir = recorrido / Mathf.Max(d, 0.001f);
            var lateral = Vector3.Cross(dir, Vector3.up).normalized * Radio() * 1.3f;
            for (var k = -1; k <= 1; k++)
            {
                var n = Physics.RaycastNonAlloc(desde + lateral * k, dir, golpes, d, capasObstaculos, QueryTriggerInteraction.Ignore);
                for (var i = 0; i < n; i++) if (golpes[i].collider != cuerpo) return false;
            }
            return true;
        }

        // Lo más alto que hay debajo y un poco por delante.
        float Techo(Vector3 p, Vector3 dir, float d)
        {
            var alturas = -Lejisimos;
            for (var k = 0; k < 3; k++)
            {
                var q = p + dir * d * k * 0.5f;
                if (Rayo(q + Vector3.up * (crucero + 4) * k * 0.5f, out var y, out _, 120)) alturas = Mathf.Max(alturas, y);
                alturas = Mathf.Max(alturas, AguaEn(q));
            }
            if (alturas > -Lejisimos) ultimoTecho = alturas;
            return ultimoTecho > -Lejisimos ? ultimoTecho : hogar.y - crucero;
        }

        // Hacia dónde va su grupo: juntos, pero sin pegarse.
        Vector3 Grupo()
        {
            var aqui = transform.position;
            Vector3 junto = Vector3.zero, igual = Vector3.zero, aparte = Vector3.zero;
            var n = 0;
            foreach (var o in todos)
            {
                if (o == this || o.especie != especie) continue;
                var v = o.transform.position - aqui;
                var d = v.magnitude;
                if (d > manada * escala * 3 || d < 0.0001f) continue;
                n++;
                junto += v;
                igual += o.rumbo;
                var minimo = Mathf.Max(largo, radio * 2) * escala * 1.6f;
                if (d < minimo) aparte -= v / d * (minimo - d) / minimo;
            }
            return n == 0 ? Vector3.zero : Vector3.ClampMagnitude(junto / n / Mathf.Max(manada * escala, 0.1f), 1) * 0.6f + igual / n * 0.7f + aparte * 2.5f;
        }

        // ------------------------------------------------------------ nadar

        void Nadar(float dt)
        {
            var aqui = transform.position;
            float talla = largo * escala, r = Radio();
            resta -= dt;
            fase -= dt;
            if (estado == Estado.Huir) { if (resta <= 0 || Cansado(dt, 0.08f)) Cambiar(Estado.Nadar); }
            else if (estado == Estado.Cazar)
            {
                if (objetivo == null || resta <= 0 || Cansado(dt, 0.07f)) { hambre = Random.Range(25f, 60f); objetivo = null; Cambiar(Estado.Nadar); }
                else if (Vector3.Distance(aqui, objetivo.position) < talla * 0.6f + 0.15f)
                {
                    var aQuien = objetivo;
                    hambre = Random.Range(50f, 110f);
                    objetivo = null;
                    Cambiar(Estado.Nadar);
                    Ataco?.Invoke(aQuien);
                }
            }
            else if (estado != Estado.Nadar) Cambiar(Estado.Nadar);
            if (estado == Estado.Nadar) aliento = Mathf.Min(aliento + dt * 0.05f, 1);
            var caja = MiAgua();
            Vector3 lo = caja.min, hi = caja.max;
            var margen = Mathf.Min(Mathf.Max(talla * 0.6f, radio * escala), Mathf.Min(caja.size.x, caja.size.z) * 0.3f);
            float sup = hi.y - alto * escala * 0.65f - 0.02f, fondoY = lo.y;
            if (Rayo(new Vector3(aqui.x, Mathf.Max(hi.y, aqui.y), aqui.z), out var y, out _, 200)) fondoY = Mathf.Max(fondoY, y);
            fondoY += alto * escala * 0.6f;
            if (sup < fondoY) sup = fondoY = (sup + fondoY) * 0.5f;
            if (destino == Ninguno || fase <= 0 || Vector3.Distance(aqui, destino) < talla * 0.8f)
            {
                fase = Random.Range(5f, 14f);
                var t = Terreno(40);
                destino = new Vector3(Mathf.Clamp(hogar.x + Random.Range(-t, t), lo.x + margen, hi.x - margen), Mathf.Lerp(fondoY, sup, Random.value * (fondo ? 0.18f : 1)), Mathf.Clamp(hogar.z + Random.Range(-t, t), lo.z + margen, hi.z - margen));
            }
            var quiero = (destino - aqui).normalized;
            if (estado == Estado.Huir) quiero = (aqui - peligroDe).normalized;
            else if (estado == Estado.Cazar && objetivo != null) quiero = (objetivo.position - aqui).normalized;
            if (manada > 0) quiero = (quiero * 0.7f + Grupo()).normalized;
            quiero.y = Mathf.Clamp(quiero.y, -0.45f, 0.45f);
            // Se aparta de las orillas, de la superficie y del fondo.
            var freno = Mathf.Max(velocidadActual * 1.3f, margen) + margen;
            quiero.x += (Mathf.Max(0, lo.x + freno - aqui.x) - Mathf.Max(0, aqui.x - hi.x + freno)) / freno * 2;
            quiero.z += (Mathf.Max(0, lo.z + freno - aqui.z) - Mathf.Max(0, aqui.z - hi.z + freno)) / freno * 2;
            quiero.y += aqui.y < fondoY ? 0.8f : aqui.y > sup ? -0.8f : 0;
            quiero.Normalize();
            // Rocas, orillas en cuesta, paredes.
            var d = velocidadActual * 1.2f + talla;
            if (Barrer(aqui, rumbo * d, r, true) < 1)
            {
                var mejor = -Lejisimos;
                var elegida = -rumbo;
                foreach (var a in new[] { 29f, -29, 57, -57, 92, -92, 137, -137, 180 })
                {
                    var dir = Girado(rumbo, a);
                    dir.y *= 0.3f;
                    var nota = Barrer(aqui, dir * d, r, true) * 2 + Vector3.Dot(dir, quiero) * 0.6f + (Mathf.Sign(a) == lado ? 0.3f : 0);
                    if (nota <= mejor) continue;
                    mejor = nota;
                    elegida = dir;
                }
                lado = Mathf.Sign(Vector3.SignedAngle(rumbo, elegida, Vector3.up));
                quiero = elegida.normalized;
            }
            velocidadActual = Mathf.MoveTowards(velocidadActual, (estado == Estado.Huir || estado == Estado.Cazar ? correr : andar) * escala, dt * Mathf.Max(correr * escala, 0.2f));
            rumbo = Vector3.Dot(rumbo, quiero) > -0.98f ? Vector3.Slerp(rumbo, quiero, 1 - Mathf.Exp(-dt * (1.4f + 1.2f / Mathf.Max(talla, 0.15f)))).normalized : Girado(rumbo, 115 * dt);
            var paso = rumbo * velocidadActual * dp;
            if (Barrer(aqui, paso.normalized * (paso.magnitude + r * 0.5f + velocidadActual * cada * 1.2f), r, true) < 1)
            {
                paso = choque.magnitude > 0.1f ? Vector3.ProjectOnPlane(paso, choque) : Vector3.zero;
                if (paso.magnitude > 0 && Barrer(aqui, paso.normalized * (paso.magnitude + r * 0.3f), r, true) < 1) paso = Vector3.zero;
            }
            if (paso.magnitude < velocidadActual * dp * 0.15f)
            {
                atasco += dt;
                if (atasco > 0.6f) // encajado en la orilla: vuelve hacia lo hondo
                {
                    destino = new Vector3(caja.center.x, sup, caja.center.z);
                    fase = 6;
                    var alCentro = (destino - aqui).normalized;
                    rumbo = Vector3.Slerp(rumbo, alCentro, Mathf.Min(dt * 2.5f, 1)).normalized;
                    paso = alCentro * andar * escala * dp * 0.8f;
                }
            }
            else atasco = 0;
            var p = aqui + paso;
            p.x = Mathf.Clamp(p.x, lo.x, hi.x);
            p.z = Mathf.Clamp(p.z, lo.z, hi.z);
            p.y = Mathf.MoveTowards(p.y, Mathf.Clamp(p.y, fondoY, sup), dt * Mathf.Max(andar * escala, 0.3f));
            Colocar(p, rumbo, Vector3.up);
            Poner("nadar", Mathf.Clamp(velocidadActual / Mathf.Max(pasos.x * escala, 0.01f), 0.6f, 2.2f));
        }

        // El agua en la que vive: la que lo rodea o la más cercana. Sin agua en la escena, un espacio alrededor de donde lo pusiste.
        Bounds MiAgua()
        {
            if (charco == null)
            {
                var cerca = 30f;
                foreach (var w in aguas)
                {
                    var d = Llano(w.ClosestPoint(new Vector3(hogar.x, w.center.y, hogar.z)) - hogar).magnitude;
                    if (d < cerca) { cerca = d; charco = w; }
                }
            }
            var t = Terreno(40);
            if (charco == null) return new Bounds(hogar, new Vector3(t * 2, t * 0.7f, t * 2));
            var caja = charco.Value;
            if (caja.size.y < alto * escala * 1.5f) // es solo la superficie: hacia abajo, hasta el fondo
                caja.SetMinMax(caja.min - Vector3.up * Mathf.Max(alto * escala * 4, 3), caja.max);
            return caja;
        }

        // ------------------------------------------------------------ sentidos

        float Radio() => Mathf.Max((vuelo > 0 || radioSuelo <= 0 ? radio : radioSuelo) * escala, 0.02f);
        float Escalon() => Mathf.Max(alto * escala * 0.28f, 0.02f);
        float Calado() => calado > 0 ? calado * escala : alto * escala * (tipo == Tipo.Tierra ? 0.62f : 0.36f);
        static bool Contiene(string[] lista, string x) => Array.IndexOf(lista, x) >= 0;
        static Vector3 Llano(Vector3 v) => new Vector3(v.x, 0, v.z);
        static Vector3 Plano(Vector3 v, Vector3 siNo) => Llano(v).magnitude > 0.01f ? Llano(v).normalized : siNo;
        static Vector3 Girado(Vector3 v, float grados) => Quaternion.AngleAxis(grados, Vector3.up) * v;

        // Pasa una bola del ancho del animal por delante. Devuelve hasta dónde llega (1 = libre).
        float Barrer(Vector3 desde, Vector3 recorrido, float r, bool enElAire = false)
        {
            choque = Vector3.zero;
            var d = recorrido.magnitude;
            if (d < 0.00001f) return 1;
            var origen = desde + Vector3.up * (enElAire ? 0 : r + Escalon());
            var n = Physics.SphereCastNonAlloc(origen, r, recorrido / d, golpes, d, capasObstaculos, QueryTriggerInteraction.Ignore);
            var cerca = d;
            for (var i = 0; i < n; i++)
            {
                var g = golpes[i];
                if (g.collider == cuerpo || g.distance >= cerca) continue;
                if (g.distance <= 0 && g.point == Vector3.zero) // ya lo está tocando
                {
                    var fuera = origen - Tocando(g.collider, origen);
                    if (fuera.sqrMagnitude < 1e-8f || Vector3.Dot(fuera, recorrido) >= 0) continue; // se está alejando
                    g.normal = fuera.normalized;
                }
                if (!enElAire && g.normal.y > planoCuesta) continue; // no es una pared: es una cuesta por la que puede subir
                cerca = g.distance;
                choque = g.normal;
            }
            return choque == Vector3.zero ? 1 : cerca / d;
        }

        static Vector3 Tocando(Collider c, Vector3 p)
        {
            var malla = c as MeshCollider;
            return c is TerrainCollider || malla != null && !malla.convex ? p : c.ClosestPoint(p);
        }

        // Dónde pisa. Para el que flota, la superficie del agua también vale.
        bool Suelo(Vector3 p, out float y, out Vector3 normal, float hondo = 0, float alza = 0)
        {
            var hay = Rayo(p, out y, out normal, hondo, alza);
            if (agua != Agua.Flota || vuelo != 0) return hay;
            var w = AguaEn(p);
            if (w <= -Lejisimos || hay && y >= w - Calado()) return hay;
            y = w - Calado();
            normal = Vector3.up;
            return true;
        }

        bool Rayo(Vector3 p, out float y, out Vector3 normal, float hondo = 0, float alza = 0)
        {
            var sobre = hondo == 0 ? Mathf.Max(alto * escala * 0.9f, 0.1f) : 0.05f + alza * (alto * escala + 0.5f);
            var bajo = hondo == 0 ? Mathf.Max(alto * escala * 3, 3) : hondo;
            var n = Physics.RaycastNonAlloc(p + Vector3.up * sobre, Vector3.down, golpes, sobre + bajo, capasObstaculos, QueryTriggerInteraction.Ignore);
            var cerca = Lejisimos;
            y = p.y;
            normal = Vector3.up;
            for (var i = 0; i < n; i++)
            {
                var g = golpes[i];
                if (g.distance >= cerca || EsAlguien(g.collider) || EsAgua(g.collider.transform)) continue; // nadie se sube encima de otro
                cerca = g.distance;
                y = g.point.y;
                normal = g.normal;
            }
            return cerca < Lejisimos;
        }

        static bool EsAlguien(Collider c)
        {
            if (c.GetComponentInParent<AureusCerebro>() != null) return true;
            foreach (var j in jugadores) if (j != null && c.transform.IsChildOf(j)) return true;
            return false;
        }

        // Altura del agua en ese punto, o -Lejisimos si no hay.
        static float AguaEn(Vector3 p)
        {
            var y = -Lejisimos;
            foreach (var c in aguas)
                if (p.x > c.min.x && p.x < c.max.x && p.z > c.min.z && p.z < c.max.z && p.y > c.min.y - 60 && p.y < c.max.y + 60) y = Mathf.Max(y, c.max.y);
            return y;
        }

        // Hay más agua de la que este animal quiere pisar.
        bool Hondo(Vector3 p)
        {
            if (agua == Agua.Flota || agua == Agua.Vive || aguas.Count == 0) return false;
            var w = AguaEn(p);
            if (w <= -Lejisimos && agua == Agua.Evita)
            {
                var m = Radio() * 0.8f;
                w = Mathf.Max(Mathf.Max(AguaEn(p + Vector3.right * m), AguaEn(p + Vector3.left * m)), Mathf.Max(AguaEn(p + Vector3.forward * m), AguaEn(p + Vector3.back * m)));
            }
            if (w <= -Lejisimos) return false;
            return w - (Rayo(p, out var y, out _) ? y : p.y) > (agua == Agua.Vadea ? alto * escala * 0.35f : -0.01f);
        }

        bool SePuede(Vector3 p)
        {
            if (!Suelo(p + Vector3.up * alto * escala * 2, out var y, out var normal, Mathf.Max(alto * escala * 8, 8))) return !haySuelo && !Hondo(p);
            if (normal.y < planoCuesta || Mathf.Abs(y - transform.position.y) > Mathf.Max(Llano(p - transform.position).magnitude * 0.6f, 0.5f)) return false;
            return !Hondo(new Vector3(p.x, y, p.z));
        }

        static void BuscarAguas()
        {
            if (Time.time - aguasEn < 4 && Time.time >= aguasEn) return;
            aguasEn = Time.time;
            aguas.Clear();
            foreach (var r in FindObjectsOfType<Renderer>()) if (EsAgua(r.transform)) aguas.Add(r.bounds);
            tapas.Clear();
            foreach (var c in FindObjectsOfType<Collider>())
            {
                if (EsAgua(c.transform)) { if (c.GetComponent<Renderer>() == null) aguas.Add(c.bounds); continue; }
                var t = c.bounds.size;
                if (!c.isTrigger && Mathf.Max(t.x, t.z) < 30 && t.y > 0.4f && !EsAlguien(c)) tapas.Add(c);
            }
            if (sol != null) return;
            sol = RenderSettings.sun;
            if (sol == null) foreach (var l in FindObjectsOfType<Light>()) if (l.type == LightType.Directional && (sol == null || l.intensity > sol.intensity)) sol = l;
        }

        static bool EsAgua(Transform t)
        {
            if (t.gameObject.layer != 4 && !SuenaAAgua(t.name)) return false; // 4 = Water, una capa que Unity trae siempre
            return t.GetComponentInParent<AureusCerebro>() == null; // un animal, aunque se llame "caballito de mar"
        }

        static bool SuenaAAgua(string nombre)
        {
            var trozo = "";
            for (var i = 0; i <= nombre.Length; i++)
            {
                var letra = i < nombre.Length && char.IsLetter(nombre[i]);
                if (letra && !(char.IsUpper(nombre[i]) && trozo != "" && char.IsLower(nombre[i - 1]))) { trozo += nombre[i]; continue; }
                if (NombresAgua.Contains(trozo.ToLowerInvariant())) return true;
                trozo = letra ? nombre[i].ToString() : "";
            }
            return false;
        }

        static void BuscarJugadores()
        {
            if (Time.time - jugadoresEn < 1 && Time.time >= jugadoresEn) return;
            jugadoresEn = Time.time;
            jugadores.Clear();
            foreach (var g in GameObject.FindGameObjectsWithTag("Player")) jugadores.Add(g.transform);
        }

        // ------------------------------------------------------------ movimientos

        void PonerMarcha()
        {
            var v = velocidadActual / escala;
            if (flota && Tiene("nadar")) { Poner("nadar", Mathf.Clamp(v / Mathf.Max(nado, 0.05f), 0.55f, 1.8f)); return; }
            var c = "caminar";
            var refe = pasos.x;
            if (Tiene("trotar") && trotar > 0 && v > (andar + trotar) * 0.5f) { c = "trotar"; refe = pasos.y; }
            if (Tiene("correr") && v > ((trotar > 0 ? trotar : andar) + correr) * 0.5f) { c = "correr"; refe = pasos.z; }
            if (Tiene(c)) Poner(c, Mathf.Clamp(v / Mathf.Max(refe, 0.001f), 0.35f, 2.3f));
            else Poner("reposo", 1);
        }

        bool Tiene(string c) => duraciones.ContainsKey(c);
        float Dura(string c) => duraciones.TryGetValue(c, out var d) ? d : 1;

        void Poner(string c, float ritmo, bool deNuevo = false)
        {
            if (!Tiene(c)) { c = (c == "aletear" || c == "planear") && Tiene("volar") ? "volar" : Tiene("reposo") ? "reposo" : c == "volar" ? "aletear" : Tiene("posado") ? "posado" : clip; if (c == "") return; }
            if (animal != null) animal.velocidad = ritmo;
            else if (animador != null) animador.speed = ritmo;
            if (c == clip && !deNuevo) return;
            var mismo = c == clip;
            clip = c;
            mio = true;
            if (animal != null) animal.Reproducir(c);
            else if (animador != null) { if (mismo) animador.Play(c, 0, 0); else animador.CrossFadeInFixedTime(c, 0.25f, 0, 0); }
            mio = false;
        }
    }
}
