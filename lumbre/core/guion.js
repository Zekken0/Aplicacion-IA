/** Punto de partida del editor de guiones de Bob. */
export const GUION_EJEMPLO = `# Espada con guarda dorada. Medidas en metros, eje Z hacia arriba.
hoja = extrude2d([(-0.045,0),(0.045,0),(0.038,0.85),(0,1.0),(-0.038,0.85)], h=0.014) | bevel(all, 0.005, segs=1) | rot(90,0,0) | move(0,0.007,0.12) | mat("brushed_steel", color=(0.8,0.85,0.92))
guarda = tube([(-0.17,0,0.16),(-0.1,0,0.115),(0,0,0.105),(0.1,0,0.115),(0.17,0,0.16)], r=[0.012,0.018,0.026,0.018,0.012]) | add(sphere(0.022), at=[(-0.17,0,0.165),(0.17,0,0.165)]) | mat("gold")
mango = cyl(0.017, 0.2, z0=-0.1) | mat("leather", color=(0.3,0.12,0.06))
anillos = torus(0.019, 0.004, at=[(0,0,-0.09+i*0.022) for i in range(9)]) | mat("brass")
pomo = sphere(0.035, at=(0,0,-0.125)) | mat("gold")
gema = icosphere(0.02, 1, at=(0,-0.022,0.105)) | mat(color=(0.8,0.05,0.1), roughness=0.05, emissive=(1,0.1,0.1), emission=2)
`;
