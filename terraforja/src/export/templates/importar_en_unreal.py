# Generado por TerraForja. Ejecutar dentro del editor de Unreal Engine 5.
import json
import math
import os

import unreal

AQUI = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(AQUI, "mapa.json"), encoding="utf-8") as f:
    MAPA = json.load(f)
DESTINO = "/Game/TerraForja/" + MAPA["carpeta"]

activos = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
actores = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
herramientas = unreal.AssetToolsHelpers.get_asset_tools()


def importar(relativo, carpeta):
    tarea = unreal.AssetImportTask()
    tarea.filename = os.path.join(AQUI, relativo.replace("/", os.sep))
    tarea.destination_path = carpeta
    tarea.automated = True
    tarea.replace_existing = True
    tarea.save = True
    herramientas.import_asset_tasks([tarea])


def versiones(malla, lista):
    """Versión ligera y foto lejana como LOD: Unreal cambia de una a otra según lo que ocupe en pantalla."""
    try:
        editor = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
        for i, relativo in enumerate(lista):
            otra = importar_malla(relativo)
            if otra:
                editor.set_lod_from_static_mesh(malla, i + 1, otra, 0, True)
        editor.set_lod_screen_sizes(malla, [1.0, 0.35, 0.12][:len(lista) + 1])
        activos.save_loaded_asset(malla)
    except Exception as e:
        unreal.log_warning("TerraForja: versiones lejanas no configuradas: {}".format(e))


def importar_malla(relativo):
    """Importa un GLB en su propia carpeta y devuelve su StaticMesh."""
    nombre = os.path.splitext(os.path.basename(relativo))[0]
    carpeta = DESTINO + "/" + relativo.split("/")[0] + "/" + nombre
    importar(relativo, carpeta)
    for ruta in activos.list_assets(carpeta, recursive=True):
        activo = activos.load_asset(ruta)
        if isinstance(activo, unreal.StaticMesh):
            return activo
    unreal.log_warning("TerraForja: no se obtuvo malla de " + relativo)
    return None


def solida(malla, tronco=None):
    """Colisión con la forma exacta de la malla o, en los árboles, solo con su tronco."""
    try:
        if tronco:
            malla.set_editor_property("complex_collision_mesh", tronco)
        cuerpo = malla.get_editor_property("body_setup")
        cuerpo.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
        activos.save_loaded_asset(malla)
    except Exception as e:
        unreal.log_warning("TerraForja: colisión no configurada: {}".format(e))


def nuevo_material(nombre):
    ruta = DESTINO + "/Materiales/" + nombre
    if activos.does_asset_exist(ruta):
        activos.delete_asset(ruta)
    return herramientas.create_asset(nombre, DESTINO + "/Materiales", unreal.Material, unreal.MaterialFactoryNew())


def lineal(hexa):
    canal = lambda i: (int(hexa[i:i + 2], 16) / 255.0) ** 2.2
    return unreal.LinearColor(canal(1), canal(3), canal(5), 1.0)


def crear(clase_o_activo, pos, rot, etiqueta, carpeta, escala=None):
    if isinstance(clase_o_activo, type):
        actor = actores.spawn_actor_from_class(clase_o_activo, pos, rot)
    else:
        actor = actores.spawn_actor_from_object(clase_o_activo, pos, rot)
    if actor is None:
        return None
    actor.set_actor_label(etiqueta)
    actor.set_folder_path(MAPA["nombre"] + "/" + carpeta)
    if escala is not None:
        actor.set_actor_scale3d(escala)
    return actor


def terreno():
    importar("texturas/terreno_color.jpg", DESTINO + "/Texturas")
    lib = unreal.MaterialEditingLibrary
    material = nuevo_material("M_Terreno")
    muestra = lib.create_material_expression(material, unreal.MaterialExpressionTextureSample, -400, 0)
    muestra.texture = activos.load_asset(DESTINO + "/Texturas/terreno_color")
    lib.connect_material_property(muestra, "RGB", unreal.MaterialProperty.MP_BASE_COLOR)
    rugosidad = lib.create_material_expression(material, unreal.MaterialExpressionConstant, -400, 300)
    rugosidad.r = 0.95
    lib.connect_material_property(rugosidad, "", unreal.MaterialProperty.MP_ROUGHNESS)
    lib.recompile_material(material)
    activos.save_loaded_asset(material)
    for i, bloque in enumerate(MAPA["bloques"]):
        malla = importar_malla(bloque)
        if malla:
            malla.set_material(0, material)
            solida(malla)
            crear(malla, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0), "Terreno_{}".format(i), "Terreno")


def ambiente():
    x, y, z = MAPA["sol"]["direccion"]
    rot = unreal.Rotator(roll=0, pitch=math.degrees(math.asin(-z)), yaw=math.degrees(math.atan2(-y, -x)))
    sol = crear(unreal.DirectionalLight, unreal.Vector(0, 0, 5000), rot, "Sol", "Ambiente")
    luz = sol.get_component_by_class(unreal.DirectionalLightComponent)
    luz.set_mobility(unreal.ComponentMobility.MOVABLE)
    luz.set_intensity(MAPA["sol"]["intensidad"])
    luz.set_light_color(lineal(MAPA["sol"]["color"]))
    crear(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0), "Cielo", "Ambiente")
    cielo = crear(unreal.SkyLight, unreal.Vector(0, 0, 3000), unreal.Rotator(0, 0, 0), "LuzCielo", "Ambiente")
    comp = cielo.get_component_by_class(unreal.SkyLightComponent)
    comp.set_mobility(unreal.ComponentMobility.MOVABLE)
    comp.set_editor_property("real_time_capture", True)
    if MAPA["niebla"] > 0:
        niebla = crear(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0), "Niebla", "Ambiente")
        niebla.get_component_by_class(unreal.ExponentialHeightFogComponent).set_fog_density(MAPA["niebla"])
    agua = MAPA["agua"]
    if agua["activa"]:
        lib = unreal.MaterialEditingLibrary
        mat = nuevo_material("M_Agua")
        mat.set_editor_property("blend_mode", unreal.BlendMode.BLEND_TRANSLUCENT)
        color = lib.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -400, 0)
        color.constant = lineal(agua["color"])
        lib.connect_material_property(color, "", unreal.MaterialProperty.MP_BASE_COLOR)
        opacidad = lib.create_material_expression(mat, unreal.MaterialExpressionConstant, -400, 200)
        opacidad.r = agua["opacidad"]
        lib.connect_material_property(opacidad, "", unreal.MaterialProperty.MP_OPACITY)
        lib.recompile_material(mat)
        activos.save_loaded_asset(mat)
        plano = crear(activos.load_asset("/Engine/BasicShapes/Plane"), unreal.Vector(0, 0, agua["nivel"]), unreal.Rotator(0, 0, 0), "Agua", "Ambiente", unreal.Vector(agua["tamano"], agua["tamano"], 1))
        comp = plano.get_component_by_class(unreal.StaticMeshComponent)
        comp.set_material(0, mat)
        comp.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)


def sembrar(malla, transformaciones, nombre):
    """Vegetación como follaje instanciado; devuelve False si no se puede."""
    try:
        ruta = DESTINO + "/Follaje/FT_" + nombre
        if activos.does_asset_exist(ruta):
            activos.delete_asset(ruta)
        tipo = herramientas.create_asset("FT_" + nombre, DESTINO + "/Follaje", unreal.FoliageType_InstancedStaticMesh, unreal.FoliageType_InstancedStaticMeshFactory())
        tipo.set_editor_property("mesh", malla)
        activos.save_loaded_asset(tipo)
        mundo = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
        unreal.InstancedFoliageActor.add_instances(mundo, tipo, transformaciones)
        return True
    except Exception as e:
        unreal.log_warning("TerraForja: follaje no disponible ({}); se usan actores.".format(e))
        return False


def objetos(paso):
    recursos = {}
    follaje = {}
    for datos in MAPA["objetos"]:
        paso()
        r, nombre, sembrado = datos[0], datos[1], datos[2]
        pos = unreal.Vector(*datos[3:6])
        giro = unreal.Quat(*datos[6:10])
        escala = unreal.Vector(*datos[10:13])
        info = MAPA["recursos"][r]
        if info["tipo"] == "marker":
            crear(unreal.TargetPoint, pos, giro.rotator(), nombre, "Objetos", escala)
            continue
        if info["tipo"] == "light":
            continue  # las luces se crean aparte, con sus valores
        if r not in recursos:
            activo = None
            if info["prefab"] and activos.does_asset_exist(info["prefab"]):
                activo = activos.load_asset(info["prefab"])
            if activo is None:
                activo = importar_malla(info["modelo"])
                if activo and info.get("versiones"):
                    versiones(activo, info["versiones"])
                if activo and info["colision"]:
                    solida(activo, importar_malla(info["tronco"]) if info.get("tronco") else None)
            recursos[r] = activo
        activo = recursos[r]
        if activo is None:
            continue
        if sembrado and isinstance(activo, unreal.StaticMesh):
            follaje.setdefault(r, []).append((unreal.Transform(pos, giro.rotator(), escala), nombre))
        else:
            crear(activo, pos, giro.rotator(), nombre, "Objetos", escala)
    for r, lista in follaje.items():
        nombre = os.path.splitext(os.path.basename(MAPA["recursos"][r]["modelo"]))[0]
        if not sembrar(recursos[r], [t for t, _ in lista], nombre):
            for t, etiqueta in lista:
                crear(recursos[r], t.translation, t.rotation.rotator(), etiqueta, "Vegetacion", t.scale3d)


def efectos():
    """Environment Settings: luz, sombras, niebla con volumen, nubes y efectos de imagen."""
    e = MAPA["efectos"]

    def poner(objeto, **valores):
        for k, v in valores.items():
            try:
                objeto.set_editor_property(k, v)
            except Exception as x:
                unreal.log_warning("TerraForja: no se pudo ajustar {} ({}).".format(k, x))

    for actor in actores.get_all_level_actors():
        etiqueta = actor.get_actor_label()
        if etiqueta == "Sol":
            luz = actor.get_component_by_class(unreal.DirectionalLightComponent)
            poner(luz, cast_shadows=e["shadows"]["on"], light_source_angle=0.5 * e["shadows"]["suavidad"], dynamic_shadow_distance_movable_light=20000.0 * e["shadows"]["distancia"], cast_cloud_shadows=e["clouds"]["on"], volumetric_scattering_intensity=1.0 + e["volfog"]["rayos"])
        elif etiqueta == "LuzCielo":
            poner(actor.get_component_by_class(unreal.SkyLightComponent), intensity=1.0 if e["ambient"]["on"] else 0.0)
    if e["volfog"]["on"]:
        v = e["volfog"]
        bruma = crear(unreal.ExponentialHeightFog, unreal.Vector(0, 0, v["altura"] * 100), unreal.Rotator(0, 0, 0), "Bruma", "Ambiente")
        poner(bruma.get_component_by_class(unreal.ExponentialHeightFogComponent), fog_density=0.12 * v["densidad"], fog_height_falloff=min(2.0, 4.0 / v["caida"]), enable_volumetric_fog=True, volumetric_fog_scattering_distribution=min(0.85, 0.3 + 0.3 * v["rayos"]))
    if e["clouds"]["on"]:
        nubes = crear(unreal.VolumetricCloud, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0), "Nubes", "Ambiente")
        poner(nubes.get_component_by_class(unreal.VolumetricCloudComponent), layer_bottom_altitude=max(0.5, e["clouds"]["altura"] / 250.0))
    if any(e[k]["on"] for k in ("bloom", "grading", "dof", "motion", "vignette", "exposure", "gi")):
        volumen = crear(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0), "EfectosDeImagen", "Ambiente")
        poner(volumen, unbound=True)
        imagen(volumen, e, poner)
    # Zonas: el mismo tipo de volumen, limitado a su caja (el pincel de serie mide 200 unidades).
    for z in MAPA["zonas"]:
        qx, qy, qz, qw = z["q"]
        sx, sy, sz = z["s"]
        volumen = crear(unreal.PostProcessVolume, unreal.Vector(*z["p"]), unreal.Quat(qx, qy, qz, qw).rotator(), z["nombre"], "Zonas", unreal.Vector(sx / 2.0, sy / 2.0, sz / 2.0))
        poner(volumen, unbound=False, blend_radius=z["transicion"], priority=1.0)
        imagen(volumen, z["efectos"], poner)


def imagen(volumen, e, poner):
    """Pasa los efectos de imagen a un PostProcessVolume."""
    def activo(k):
        return k in e and e[k]["on"]

    s = volumen.get_editor_property("settings")

    def ajuste(**valores):
        for k, v in valores.items():
            poner(s, **{"override_" + k: True, k: v})

    if activo("bloom"):
        ajuste(bloom_intensity=e["bloom"]["intensidad"] * 1.5, bloom_threshold=e["bloom"]["umbral"])
    if activo("vignette"):
        ajuste(vignette_intensity=e["vignette"]["fuerza"])
    if activo("motion"):
        ajuste(motion_blur_amount=min(1.0, e["motion"]["fuerza"]))
    if activo("exposure"):
        ajuste(auto_exposure_bias=e["exposure"]["valor"])
    if activo("dof"):
        ajuste(depth_of_field_focal_distance=e["dof"]["enfoque"] * 100, depth_of_field_fstop=max(1.0, 6.0 / max(0.2, e["dof"]["desenfoque"])))
    if activo("gi"):
        ajuste(ambient_occlusion_intensity=min(1.0, e["gi"]["oclusion"] * 0.5), ambient_occlusion_radius=e["gi"]["radio"] * 100, indirect_lighting_intensity=e["gi"]["rebote"] + 0.4)
    if activo("grading"):
        g = e["grading"]
        ajuste(color_saturation=unreal.Vector4(1, 1, 1, g["saturacion"]), color_contrast=unreal.Vector4(1, 1, 1, g["contraste"]), color_gain=unreal.Vector4(1, 1, 1, g["brillo"]), white_temp=6500.0 + 2000.0 * g["temperatura"], white_tint=0.4 * g["matiz"])
    poner(volumen, settings=s)


def luces():
    for i, l in enumerate(MAPA["luces"]):
        luz = crear(unreal.PointLight, unreal.Vector(*l["p"]), unreal.Rotator(0, 0, 0), "Luz_{}".format(i), "Luces")
        c = luz.get_component_by_class(unreal.PointLightComponent)
        c.set_mobility(unreal.ComponentMobility.MOVABLE)
        c.set_intensity(5000.0 * l["fuerza"])
        c.set_light_color(lineal(l["color"]))
        c.set_attenuation_radius(l["alcance"])


def limites():
    """Paredes invisibles en los cuatro bordes del mapa."""
    lim = MAPA["limite"]
    if lim <= 0:
        return
    cubo = activos.load_asset("/Engine/BasicShapes/Cube")
    largo = lim / 50.0 + 4
    for i, (x, y, ex, ey) in enumerate([(lim + 100, 0, 2, largo), (-lim - 100, 0, 2, largo), (0, lim + 100, largo, 2), (0, -lim - 100, largo, 2)]):
        pared = crear(cubo, unreal.Vector(x, y, 0), unreal.Rotator(0, 0, 0), "Limite_{}".format(i), "Limites", unreal.Vector(ex, ey, 6000))
        pared.set_actor_hidden_in_game(True)
        pared.get_component_by_class(unreal.StaticMeshComponent).set_visibility(False)


def horizonte():
    mallas = {}
    for i, (modelo, x, y, z, qx, qy, qz, qw, s) in enumerate(MAPA["horizonte"]):
        if modelo not in mallas:
            mallas[modelo] = importar_malla(modelo)
        if mallas[modelo]:
            crear(mallas[modelo], unreal.Vector(x, y, z), unreal.Quat(qx, qy, qz, qw).rotator(), "Horizonte_{}".format(i), "Horizonte", unreal.Vector(s, s, s))


def pasto():
    for i, grupo in enumerate(MAPA["pasto"]):
        malla = importar_malla(grupo["modelo"])
        if malla:
            sembrar(malla, [unreal.Transform(unreal.Vector(x, y, z), unreal.Rotator(0, 0, giro), unreal.Vector(s, s, s)) for x, y, z, giro, s in grupo["piezas"]], "pasto_{}".format(i))


def main():
    with unreal.ScopedSlowTask(len(MAPA["objetos"]) + 3, "Importando mapa de TerraForja...") as tarea:
        tarea.make_dialog(True)
        tarea.enter_progress_frame(1, "Terreno")
        terreno()
        tarea.enter_progress_frame(1, "Ambiente")
        ambiente()
        horizonte()
        limites()
        efectos()
        luces()
        objetos(lambda: tarea.enter_progress_frame(1, "Objetos"))
        tarea.enter_progress_frame(1, "Pasto")
        pasto()
    unreal.log("TerraForja: mapa importado. Revisa el nivel y guárdalo.")


main()
