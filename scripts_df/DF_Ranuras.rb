#==============================================================================
# ** DF_Ranuras — Valdeniebla
#------------------------------------------------------------------------------
#  Seis ranuras de equipo: Arma, Escudo, Casco, Coraza, Guantes y Botas.
#  En el editor, los guantes y las botas se crean como "Accesorio" y se marcan
#  en la nota con <ranura: guantes> o <ranura: botas>.
#==============================================================================
module DF
  RANURAS = [0, 1, 2, 3, 5, 6]                      # tipos de equipo del personaje
  NOMBRES_RANURA = { 5 => "Guantes", 6 => "Botas" }
  ETIQUETA_RANURA = { "guantes" => 5, "botas" => 6 }
end

module DataManager
  class << self
    alias df_ranuras_load_database load_database
    def load_database
      df_ranuras_load_database
      $data_armors.each do |armor|
        next unless armor
        etype = DF::ETIQUETA_RANURA[(DF.nota(armor, "ranura") || "").downcase]
        armor.etype_id = etype if etype
      end
    end
  end
end

module Vocab
  class << self
    alias df_ranuras_etype etype
    def etype(etype_id)
      DF::NOMBRES_RANURA[etype_id] || df_ranuras_etype(etype_id)
    end
  end
end

class Game_Actor < Game_Battler
  def equip_slots
    return [0, 0, 2, 3, 5, 6] if dual_wield?
    DF::RANURAS
  end
end

class Window_EquipSlot < Window_Selectable
  def visible_line_number
    6
  end
end
