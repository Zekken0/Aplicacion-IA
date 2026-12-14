extends Node
## Bus de eventos global (Autoload "EventBus").
##
## Desacopla los sistemas: el jugador, los enemigos, los objetos interactuables
## y la UI se comunican mediante señales sin necesidad de conocerse entre sí.

# --- Interacción ---------------------------------------------------------------

## Cambia el objeto interactuable al que apunta el jugador ("" = ninguno).
signal interaction_prompt_changed(prompt: String)

## Solicita mostrar un mensaje temporal en pantalla durante [param duration] segundos.
signal notification_requested(text: String, duration: float)

# --- Jugador ---------------------------------------------------------------------

signal player_health_changed(current: float, maximum: float)
signal player_damaged(amount: float)
signal player_died
signal player_respawned

## El ataque del jugador ha impactado en algo que puede recibir daño.
signal hit_confirmed(damage: float, killed: bool)

## Experiencia ganada al matar algo en [param at] (el HUD muestra "+X exp").
signal xp_gained(amount: float, at: Vector3)

# --- Jefes -----------------------------------------------------------------------

## Un jefe entra en combate (el HUD muestra su barra).
signal boss_engaged(boss_name: String, current: float, maximum: float)
signal boss_health_changed(current: float, maximum: float)
## Un jefe sale de combate (el jugador huyó o murió). El HUD oculta su barra.
signal boss_disengaged
signal boss_defeated(boss_name: String)
## El jefe ha vuelto a aparecer tras su muerte.
signal boss_respawned(boss_name: String)
