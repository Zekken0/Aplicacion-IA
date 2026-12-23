using UnityEngine;

/// Pasa la luz de la escena a los materiales de Entorno. Va en la luz direccional.
[ExecuteAlways, RequireComponent(typeof(Light))]
public class SolEntorno : MonoBehaviour
{
    public Texture2D cielo;
    public float ambiente = 1f;

    void Update()
    {
        var luz = GetComponent<Light>();
        Shader.SetGlobalVector("_EntornoSolDir", -transform.forward);
        Shader.SetGlobalVector("_EntornoSolColor", (Vector4)(luz.color.linear * luz.intensity));
        Shader.SetGlobalFloat("_EntornoAmbiente", ambiente);
        if (cielo != null) Shader.SetGlobalTexture("_EntornoCielo", cielo);
    }
}
