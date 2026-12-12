extends Node
## Bus de eventos global (Autoload "EventBus").
##
## Desacopla los sistemas: el jugador, los objetos interactuables y la UI
## se comunican mediante señales sin necesidad de conocerse entre sí.
## Se irá ampliando en fases futuras (combate, inventario, encantamientos...).

## Se emite cuando cambia el objeto interactuable al que apunta el jugador.
## [param prompt] vacío significa "no hay nada interactuable delante".
signal interaction_prompt_changed(prompt: String)

## Solicita mostrar un mensaje temporal en pantalla durante [param duration] segundos.
signal notification_requested(text: String, duration: float)
