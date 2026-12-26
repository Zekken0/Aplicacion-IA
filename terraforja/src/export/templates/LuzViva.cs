using UnityEngine;

/// Parpadeo de velas, antorchas y chimeneas. Generado por TerraForja.
public class LuzViva : MonoBehaviour
{
    [Range(0, 1)] public float parpadeo = 0.4f;
    Light luz;
    float fuerza, semilla;

    void Start()
    {
        luz = GetComponent<Light>();
        fuerza = luz.intensity;
        semilla = Random.value * 50;
    }

    void Update()
    {
        float t = Time.time;
        luz.intensity = fuerza * (1 - parpadeo * (0.32f + 0.3f * Mathf.Sin(t * 11 + semilla) * Mathf.Sin(t * 7.3f + semilla * 2.1f) + 0.2f * Mathf.Sin(t * 23 + semilla * 3.7f)));
    }
}
