# Uso: cmake -DSALIDA=x.cpp -DARCHIVOS=a|b|c -P embeber.cmake
# Convierte archivos en un .cpp con la función recurso(nombre).
string(REPLACE "|" ";" ARCHIVOS "${ARCHIVOS}")
set(datos "")
set(mapa "")
set(i 0)
foreach(f IN LISTS ARCHIVOS)
  get_filename_component(n "${f}" NAME)
  file(READ "${f}" hex HEX)
  string(REGEX REPLACE "(..)" "0x\\1," hex "${hex}")
  string(APPEND datos "static const unsigned char d${i}[] = {${hex}};\n")
  string(APPEND mapa "    {\"${n}\", std::string(reinterpret_cast<const char*>(d${i}), sizeof d${i})},\n")
  math(EXPR i "${i}+1")
endforeach()
file(WRITE "${SALIDA}" "#include \"recursos.h\"\n#include <map>\n${datos}
const std::string& recurso(const std::string& nombre) {
  static const std::map<std::string, std::string> m = {\n${mapa}  };
  return m.at(nombre);
}\n")
