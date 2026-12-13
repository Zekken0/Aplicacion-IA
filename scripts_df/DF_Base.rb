#==============================================================================
# ** DF_Base — Valdeniebla
#------------------------------------------------------------------------------
#  Resolución 640x480, fuentes, colores de rareza, posición de los enemigos,
#  equipo inicial y música de victoria del jefe.
#  Va en Materiales, debajo de "( Insert here )" y encima de Main.
#==============================================================================
module DF
  ANCHO, ALTO = 640, 480
  FUENTE_TEXTO  = ["Alegreya", "Georgia", "Times New Roman"]
  FUENTE_TITULO = ["Cinzel", "Alegreya", "Georgia"]
  # Índice de color del windowskin (Graphics/System/Window.png) para cada rareza.
  COLOR_RAREZA = { "común" => 0, "poco común" => 4, "rara" => 5, "épica" => 6, "ultra rara" => 7 }
  # Equipo con el que empieza la partida (además del que lleva puesto).
  INICIO = [[:armor, 3, 1], [:armor, 6, 1], [:item, 1, 2]]
  # Grupos de enemigos que son jefes: al vencerlos suena este cierre en vez del ME normal.
  JEFES = { "Maw, el Devorador" => "combate_jefe_final" }

  # Lee <etiqueta: valor> de la nota de un objeto de la base de datos.
  def self.nota(obj, etiqueta)
    return nil unless obj && obj.respond_to?(:note) && obj.note
    valor = obj.note[/<#{etiqueta}:\s*([^>]+)>/i, 1].to_s.strip
    valor.empty? ? nil : valor
  end

  def self.rareza(obj)
    nota(obj, "rareza") || "común"
  end
end

Graphics.resize_screen(DF::ANCHO, DF::ALTO)

Font.default_name     = DF::FUENTE_TEXTO
Font.default_size     = 22
Font.default_bold     = false
Font.default_shadow   = false
Font.default_outline  = true
Font.default_out_color = Color.new(12, 9, 7, 200)

#------------------------------------------------------------------------------
# Nombres de objeto coloreados por rareza.
#------------------------------------------------------------------------------
class Window_Base < Window
  def rarity_color(item)
    text_color(DF::COLOR_RAREZA[DF.rareza(item)] || 0)
  end

  def draw_item_name(item, x, y, enabled = true, width = 172)
    return unless item
    draw_icon(item.icon_index, x, y, enabled)
    change_color(rarity_color(item), enabled)
    draw_text(x + 24, y, width, line_height, item.name)
  end
end

#------------------------------------------------------------------------------
# Menús de título y principal con letra Cinzel.
#------------------------------------------------------------------------------
class Window_TitleCommand < Window_Command
  def reset_font_settings
    super
    contents.font.name = DF::FUENTE_TITULO
    contents.font.size = 20
  end
  def window_width
    200
  end
  def update_placement
    self.x = (Graphics.width - width) / 2
    self.y = Graphics.height - height - 70
    self.back_opacity = 160
  end
end

class Window_MenuCommand < Window_Command
  def reset_font_settings
    super
    contents.font.name = DF::FUENTE_TITULO
    contents.font.size = 19
  end
end

#------------------------------------------------------------------------------
# Los grupos de enemigos se colocan en el editor sobre 544x416:
# se centran en la pantalla de 640x480.
#------------------------------------------------------------------------------
class Game_Troop < Game_Unit
  alias df_base_setup setup
  def setup(troop_id)
    df_base_setup(troop_id)
    dx = (Graphics.width - 544) / 2
    dy = Graphics.height - 416
    members.each do |enemy|
      enemy.screen_x += dx
      enemy.screen_y += dy
    end
  end
end

#------------------------------------------------------------------------------
# Equipo y pociones iniciales.
#------------------------------------------------------------------------------
module DataManager
  class << self
    alias df_base_setup_new_game setup_new_game
    def setup_new_game
      df_base_setup_new_game
      DF::INICIO.each do |kind, id, n|
        data = { :item => $data_items, :weapon => $data_weapons, :armor => $data_armors }[kind]
        $game_party.gain_item(data[id], n) if data && data[id]
      end
    end
  end
end

#------------------------------------------------------------------------------
# Cierre musical al vencer a un jefe.
#------------------------------------------------------------------------------
module BattleManager
  class << self
    alias df_base_play_battle_end_me play_battle_end_me
    def play_battle_end_me
      troop = $game_troop.troop
      me = troop && DF::JEFES[troop.name]
      if me
        RPG::ME.new(me, 100, 100).play
      else
        df_base_play_battle_end_me
      end
    end
  end
end
