cmake_minimum_required(VERSION 3.20)
project(ClimaForge VERSION 0.1.0 LANGUAGES C CXX)

if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Release CACHE STRING "" FORCE)
endif()
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
if(MSVC)
  add_compile_options(/utf-8 /EHsc)
  add_compile_definitions(NOMINMAX _CRT_SECURE_NO_WARNINGS)
elseif(MINGW)
  add_link_options(-static)
endif()

include(FetchContent)
set(FETCHCONTENT_QUIET OFF)
FetchContent_Declare(json URL https://github.com/nlohmann/json/releases/download/v3.11.3/json.tar.xz)
FetchContent_Declare(glfw URL https://github.com/glfw/glfw/archive/refs/tags/3.4.tar.gz)
FetchContent_Declare(imgui URL https://github.com/ocornut/imgui/archive/refs/tags/v1.91.5.tar.gz)
FetchContent_Declare(miniaudio URL https://github.com/mackron/miniaudio/archive/refs/tags/0.11.21.tar.gz SOURCE_SUBDIR solo-cabecera)
FetchContent_Declare(pfd URL https://github.com/samhocevar/portable-file-dialogs/archive/refs/tags/0.1.0.tar.gz)
set(GLFW_BUILD_DOCS OFF CACHE BOOL "" FORCE)
set(GLFW_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(GLFW_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(GLFW_INSTALL OFF CACHE BOOL "" FORCE)
FetchContent_MakeAvailable(json glfw imgui pfd miniaudio)
find_package(OpenGL REQUIRED)
find_package(Threads REQUIRED)

# Scripts, shaders y fuente dentro del ejecutable
file(GLOB RECURSOS CONFIGURE_DEPENDS ${CMAKE_SOURCE_DIR}/godot/*.gd*)
list(APPEND RECURSOS ${imgui_SOURCE_DIR}/misc/fonts/Roboto-Medium.ttf)
string(REPLACE ";" "|" RECURSOS_ARG "${RECURSOS}")
add_custom_command(OUTPUT ${CMAKE_BINARY_DIR}/recursos.cpp
  COMMAND ${CMAKE_COMMAND} -DSALIDA=${CMAKE_BINARY_DIR}/recursos.cpp "-DARCHIVOS=${RECURSOS_ARG}" -P ${CMAKE_SOURCE_DIR}/cmake/embeber.cmake
  DEPENDS ${RECURSOS} cmake/embeber.cmake VERBATIM)

# Núcleo sin interfaz
add_library(nucleo STATIC src/clima.cpp src/presets.cpp src/exportador.cpp src/simulacion.cpp src/sonido.cpp ${CMAKE_BINARY_DIR}/recursos.cpp)
target_include_directories(nucleo PUBLIC src)
target_link_libraries(nucleo PRIVATE nlohmann_json::nlohmann_json)

add_library(imgui STATIC
  ${imgui_SOURCE_DIR}/imgui.cpp ${imgui_SOURCE_DIR}/imgui_draw.cpp ${imgui_SOURCE_DIR}/imgui_tables.cpp
  ${imgui_SOURCE_DIR}/imgui_widgets.cpp ${imgui_SOURCE_DIR}/misc/cpp/imgui_stdlib.cpp
  ${imgui_SOURCE_DIR}/backends/imgui_impl_glfw.cpp ${imgui_SOURCE_DIR}/backends/imgui_impl_opengl3.cpp)
target_include_directories(imgui PUBLIC ${imgui_SOURCE_DIR} ${imgui_SOURCE_DIR}/backends ${imgui_SOURCE_DIR}/misc/cpp)
target_link_libraries(imgui PUBLIC glfw OpenGL::GL)

add_executable(ClimaForge src/main.cpp src/interfaz.cpp src/vista.cpp src/audio.cpp)
target_include_directories(ClimaForge PRIVATE ${glfw_SOURCE_DIR}/deps ${pfd_SOURCE_DIR} ${miniaudio_SOURCE_DIR})
target_link_libraries(ClimaForge PRIVATE nucleo imgui Threads::Threads ${CMAKE_DL_LIBS})
if(WIN32)
  # Sin consola negra detrás de la ventana
  if(MSVC)
    target_link_options(ClimaForge PRIVATE /SUBSYSTEM:WINDOWS /ENTRY:mainCRTStartup)
  else()
    target_link_options(ClimaForge PRIVATE -mwindows)
  endif()
endif()

enable_testing()
add_executable(pruebas tests/pruebas.cpp)
target_link_libraries(pruebas PRIVATE nucleo)
add_test(NAME nucleo COMMAND pruebas)
