using System;
using UnityEngine;

/// Pasa de un momento del día al siguiente mezclando cielo, sol y niebla.
/// Generado por TerraForja: pon "activo" a falso para pararlo o llama a IrA("Tarde").
public class CicloAmbiente : MonoBehaviour
{
    [Serializable] public class Propiedad { public string nombre; public bool color; public float[] v; }
    [Serializable] public class Momento
    {
        public string nombre, color, colorNiebla;
        public float[] direccion;
        public float intensidad, niebla;
        public Propiedad[] cielo;
    }

    public Light sol;
    public bool activo = true;
    public float segundos = 60;
    [Range(0.05f, 1)] public float cambio = 0.3f;
    public int inicial;
    public Momento[] momentos;

    float tiempo;
    Material cielo;

    void Start()
    {
        tiempo = inicial * segundos;
        // Copia: el material del proyecto no cambia.
        if (RenderSettings.skybox != null) RenderSettings.skybox = cielo = new Material(RenderSettings.skybox);
    }

    public void IrA(string nombre)
    {
        for (int i = 0; i < momentos.Length; i++) if (momentos[i].nombre == nombre) tiempo = i * segundos;
    }

    void Update()
    {
        if (momentos == null || momentos.Length == 0) return;
        if (activo) tiempo += Time.deltaTime;
        float t = Mathf.Repeat(tiempo / segundos, momentos.Length);
        int i = Mathf.Min((int)t, momentos.Length - 1);
        float k = Mathf.SmoothStep(0, 1, Mathf.InverseLerp(1 - cambio, 1, t - i));
        Momento a = momentos[i], b = momentos[(i + 1) % momentos.Length];
        if (sol != null)
        {
            sol.transform.rotation = Quaternion.Slerp(Giro(a), Giro(b), k);
            sol.color = Color.Lerp(Hex(a.color), Hex(b.color), k);
            sol.intensity = Mathf.Lerp(a.intensidad, b.intensidad, k);
        }
        RenderSettings.fogDensity = Mathf.Lerp(a.niebla, b.niebla, k);
        RenderSettings.fogColor = Color.Lerp(Hex(a.colorNiebla), Hex(b.colorNiebla), k);
        if (cielo == null) return;
        for (int p = 0; p < a.cielo.Length && p < b.cielo.Length; p++)
        {
            Propiedad x = a.cielo[p], y = b.cielo[p];
            if (x.color) cielo.SetColor(x.nombre, Color.Lerp(Col(x.v), Col(y.v), k));
            else cielo.SetFloat(x.nombre, Mathf.Lerp(x.v[0], y.v[0], k));
        }
    }

    static Quaternion Giro(Momento m) { return Quaternion.LookRotation(-new Vector3(m.direccion[0], m.direccion[1], m.direccion[2])); }
    static Color Col(float[] v) { return new Color(v[0], v[1], v[2], v.Length > 3 ? v[3] : 1); }
    static Color Hex(string s) { Color c; return ColorUtility.TryParseHtmlString(s, out c) ? c : Color.white; }
}
