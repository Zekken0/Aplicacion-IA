// Creado por Aureus Fauna. Ponlo en lo que asuste a los animales (un coche, una hoguera...). El jugador no lo necesita: basta la etiqueta Player.
using System.Collections.Generic;
using UnityEngine;

namespace AureusFauna
{
    [AddComponentMenu("Aureus Fauna/Asusta a los animales")]
    public class AureusSusto : MonoBehaviour
    {
        public static readonly List<AureusSusto> Todos = new List<AureusSusto>();
        void OnEnable() => Todos.Add(this);
        void OnDisable() => Todos.Remove(this);
    }
}
