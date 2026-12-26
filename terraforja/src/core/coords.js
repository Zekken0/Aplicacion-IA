// Conversión desde el espacio del editor (diestro, Y arriba, metros).
// Unity: zurdo, Y arriba -> se invierte X, igual que hace su importador de OBJ.
export const toUnity = {
  pos: ([x, y, z]) => [-x, y, z],
  quat: ([x, y, z, w]) => [x, -y, -z, w],
  scale: (s) => [...s],
};
// Unreal: zurdo, Z arriba, centímetros -> se intercambian Y y Z, como en su importador de glTF.
export const toUnreal = {
  pos: ([x, y, z]) => [x * 100, z * 100, y * 100],
  quat: ([x, y, z, w]) => [x, z, y, -w],
  scale: ([x, y, z]) => [x, z, y],
};
export const sunDirection = (env) => {
  const el = (env.sunElevation * Math.PI) / 180, az = (env.sunAzimuth * Math.PI) / 180;
  return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
};
