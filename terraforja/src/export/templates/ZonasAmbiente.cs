using System;
using UnityEngine;

/// Mezcla la niebla, el sol y la luz ambiental al entrar en cada zona. Los efectos de imagen los
/// mezcla el propio Volume de URP que hay en cada una. Generado por TerraForja.
[DefaultExecutionOrder(100)]
public class ZonasAmbiente : MonoBehaviour
{
    [Serializable] public class Zona
    {
        public string nombre;
        public Transform caja;
        public float transicion;
        public bool conSol, conLuz, conNiebla;
        public float sol, luz, niebla;
        public Color colorNiebla;
        [NonSerialized] public float peso;
    }

    public Zona[] zonas;
    public Light sol;
    public float adaptacion = 3;
    public event Action<string> CambioDeZona;
    float solBase, luzBase, nieblaBase, solPuesto = -1, luzPuesta = -1, nieblaPuesta = -1;
    Color colorBase, colorPuesto = new Color(-1, 0, 0);
    string actual = "";

    void Update()
    {
        var cam = Camera.main;
        if (cam == null || zonas == null) return;
        // Si el ciclo del día cambió un valor, ese pasa a ser el de partida.
        if (sol != null && sol.intensity != solPuesto) solBase = sol.intensity;
        if (RenderSettings.ambientIntensity != luzPuesta) luzBase = RenderSettings.ambientIntensity;
        if (RenderSettings.fogDensity != nieblaPuesta) nieblaBase = RenderSettings.fogDensity;
        if (RenderSettings.fogColor != colorPuesto) colorBase = RenderSettings.fogColor;
        float s = solBase, l = luzBase, n = nieblaBase;
        Color c = colorBase;
        string dentro = "";
        foreach (var z in zonas)
        {
            if (z.caja == null) continue;
            Vector3 p = Quaternion.Inverse(z.caja.rotation) * (cam.transform.position - z.caja.position), h = z.caja.localScale / 2;
            float lejos = new Vector3(Mathf.Max(0, Mathf.Abs(p.x) - h.x), Mathf.Max(0, Mathf.Abs(p.y) - h.y), Mathf.Max(0, Mathf.Abs(p.z) - h.z)).magnitude;
            z.peso = Mathf.Lerp(z.peso, Mathf.SmoothStep(0, 1, 1 - Mathf.Clamp01(lejos / Mathf.Max(z.transicion, 0.01f))), 1 - Mathf.Exp(-Time.deltaTime * adaptacion));
            if (lejos <= 0) dentro = z.nombre;
            if (z.conSol) s = Mathf.Lerp(s, s * z.sol, z.peso);
            if (z.conLuz) l = Mathf.Lerp(l, z.luz, z.peso);
            if (!z.conNiebla) continue;
            n = Mathf.Lerp(n, z.niebla, z.peso);
            if (z.niebla > 0) c = Color.Lerp(c, z.colorNiebla, z.peso);
        }
        if (sol != null) { sol.intensity = s; solPuesto = sol.intensity; }
        RenderSettings.ambientIntensity = l; luzPuesta = RenderSettings.ambientIntensity;
        RenderSettings.fogDensity = n; nieblaPuesta = RenderSettings.fogDensity;
        RenderSettings.fogColor = c; colorPuesto = RenderSettings.fogColor;
        if (dentro == actual) return;
        actual = dentro;
        if (CambioDeZona != null) CambioDeZona(dentro);
    }
}
