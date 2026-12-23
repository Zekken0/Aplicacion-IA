cmake_minimum_required(VERSION 3.16)
project(EntornoStudio LANGUAGES C CXX)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
	set(CMAKE_BUILD_TYPE Release)
endif()
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(MSVC)
	add_compile_options(/utf-8)
	set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()

set(GLFW_BUILD_DOCS OFF CACHE BOOL "" FORCE)
set(GLFW_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(GLFW_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(GLFW_INSTALL OFF CACHE BOOL "" FORCE)
add_subdirectory(third_party/glfw EXCLUDE_FROM_ALL)
find_package(Threads REQUIRED)

file(GLOB_RECURSE EMBED RELATIVE ${CMAKE_SOURCE_DIR} CONFIGURE_DEPENDS shaders/* templates/*)
list(APPEND EMBED assets/DejaVuSans.ttf)
set(EMBED_CPP ${CMAKE_BINARY_DIR}/embedded.cpp)
add_custom_command(OUTPUT ${EMBED_CPP}
	COMMAND ${CMAKE_COMMAND} -DROOT=${CMAKE_SOURCE_DIR} -DOUT=${EMBED_CPP} "-DFILES=${EMBED}" -P ${CMAKE_SOURCE_DIR}/cmake/embed.cmake
	DEPENDS ${EMBED} cmake/embed.cmake WORKING_DIRECTORY ${CMAKE_SOURCE_DIR} VERBATIM)

set(IMGUI third_party/imgui)
add_executable(EntornoStudio WIN32
	src/main.cpp src/params.cpp src/water_physics.cpp src/gl.cpp src/cloud_noise.cpp src/meshes.cpp src/renderer.cpp src/exporter.cpp src/project.cpp src/dialogs.cpp ${EMBED_CPP} third_party/glfw/deps/glad_gl.c
	${IMGUI}/imgui.cpp ${IMGUI}/imgui_draw.cpp ${IMGUI}/imgui_tables.cpp ${IMGUI}/imgui_widgets.cpp ${IMGUI}/backends/imgui_impl_glfw.cpp ${IMGUI}/backends/imgui_impl_opengl3.cpp)
target_include_directories(EntornoStudio PRIVATE src ${IMGUI} third_party/stb third_party/glfw/deps)
target_link_libraries(EntornoStudio PRIVATE glfw Threads::Threads)
if(WIN32)
	target_link_libraries(EntornoStudio PRIVATE opengl32 comdlg32 shell32 ole32)
	if(MINGW)
		target_link_options(EntornoStudio PRIVATE -static)
	endif()
else()
	target_link_libraries(EntornoStudio PRIVATE ${CMAKE_DL_LIBS})
endif()

enable_testing()
add_executable(test_water tests/test_water.cpp src/water_physics.cpp src/params.cpp src/project.cpp)
add_test(NAME agua COMMAND test_water)
