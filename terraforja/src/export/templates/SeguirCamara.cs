using UnityEngine;

/// Mantiene la lluvia, la nieve o las partículas alrededor de la cámara. Generado por TerraForja.
public class SeguirCamara : MonoBehaviour
{
    public float arriba;

    void LateUpdate()
    {
        var c = Camera.main;
        if (c != null) transform.position = c.transform.position + Vector3.up * arriba;
    }
}
