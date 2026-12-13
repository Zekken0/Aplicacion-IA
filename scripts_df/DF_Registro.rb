#==============================================================================
# ** DF_Registro — Valdeniebla
#------------------------------------------------------------------------------
#  Diario de la partida en la carpeta "registro" del juego.
#  - partida_actual.txt: lo que va pasando (escenas, mapas, batallas, errores).
#  - Si el juego se cierra de golpe, al abrirlo de nuevo ese diario se guarda
#    como cierre_inesperado_<fecha>.txt.
#  - Cualquier error de script se apunta con el nombre del script y la línea.
#  Para apuntar algo desde un evento: Llamar script -> DF::Registro.nota("texto")
#==============================================================================
module DF
  module Registro
    CARPETA = "registro"
    ACTUAL  = CARPETA + "/partida_actual.txt"
    FIN     = "== FIN DE PARTIDA =="
    GUARDAR_CIERRES = 5

    def self.iniciar
      @terminado = false
      Dir.mkdir(CARPETA) unless File.directory?(CARPETA)
      if File.exist?(ACTUAL) && !File.read(ACTUAL).include?(FIN)
        nombre = CARPETA + "/cierre_inesperado_" + Time.now.strftime("%Y-%m-%d_%H-%M-%S") + ".txt"
        File.rename(ACTUAL, nombre)
        limpiar_cierres
      end
      File.open(ACTUAL, "w") do |f|
        f.puts "Valdeniebla — registro de partida"
        f.puts "Inicio: " + Time.now.strftime("%Y-%m-%d %H:%M:%S")
        f.puts "Pantalla: #{Graphics.width}x#{Graphics.height}  RGSS: #{RUBY_VERSION}"
        f.puts "-" * 60
      end
    rescue StandardError
      # Si no se puede escribir (carpeta protegida), el juego sigue sin registro.
    end

    def self.nota(texto)
      File.open(ACTUAL, "a") { |f| f.puts Time.now.strftime("[%H:%M:%S] ") + texto.to_s }
    rescue StandardError
    end

    def self.error(e)
      lineas = ["ERROR: #{e.class}: #{e.message}"]
      (e.backtrace || []).first(15).each { |l| lineas << "    " + traducir(l) }
      lineas.each { |l| nota(l) }
    end

    def self.terminar(motivo)
      return if @terminado
      @terminado = true
      nota("Fin: " + motivo)
      File.open(ACTUAL, "a") { |f| f.puts FIN }
    rescue StandardError
    end

    # "{0123}:45:in `metodo'" -> "DF_Base:45:in `metodo'"
    def self.traducir(linea)
      linea.sub(/\{(\d+)\}/) do
        s = $RGSS_SCRIPTS && $RGSS_SCRIPTS[$1.to_i]
        s ? s[1].to_s : $&
      end
    end

    def self.limpiar_cierres
      viejos = Dir.glob(CARPETA + "/cierre_inesperado_*.txt").sort
      (viejos.size - GUARDAR_CIERRES).times { |i| File.delete(viejos[i]) }
    rescue StandardError
    end
  end
end

# Por si el juego se cierra sin pasar por SceneManager (por ejemplo, con la X).
at_exit { DF::Registro.terminar("salida del programa") }

module SceneManager
  class << self
    alias df_registro_run run
    def run
      DF::Registro.iniciar
      df_registro_run
      DF::Registro.terminar("salida normal")
    rescue RGSSReset
      DF::Registro.terminar("reinicio (F12)")
      raise
    rescue SystemExit
      DF::Registro.terminar("ventana cerrada")
      raise
    rescue Exception => e
      DF::Registro.error(e)
      DF::Registro.terminar("error")
      raise
    end

    alias df_registro_goto goto
    def goto(scene_class)
      DF::Registro.nota("Escena: #{scene_class}")
      df_registro_goto(scene_class)
    end

    alias df_registro_call call
    def call(scene_class)
      DF::Registro.nota("Escena: #{scene_class}")
      df_registro_call(scene_class)
    end
  end
end

class Game_Map
  alias df_registro_setup setup
  def setup(map_id)
    df_registro_setup(map_id)
    DF::Registro.nota("Mapa #{map_id}: #{display_name}")
  end
end

module BattleManager
  class << self
    alias df_registro_setup setup
    def setup(troop_id, can_escape = true, can_lose = false)
      df_registro_setup(troop_id, can_escape, can_lose)
      t = $data_troops[troop_id]
      DF::Registro.nota("Batalla: #{t ? t.name : troop_id}")
    end
  end
end
