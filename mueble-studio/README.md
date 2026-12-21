# Furniture & Home Studio

Aplicación de escritorio para Windows que crea muebles e interiores en 3D. Es un único `.exe` de unos 10 MB:
no se instala y no lleva Electron, usa el componente WebView2 que ya incluye Windows 10 y 11.

## Qué hace

- **Muebles a medida:** sillas, mesas, camas, armarios, sofás, estanterías, lámparas, alfombras y plantas, con sus medidas, estilos de patas, respaldos, frentes, cajones…
- **Materiales:** maderas, lacas, metales, telas, cuero, piedra y vidrio, con el color que quieras en cada parte.
- **Habitaciones:** medidas, suelo, color de paredes, puertas y ventanas.
- **Colocación visual:** se arrastran los muebles; se pegan a la pared, no salen de la habitación y avisa si se solapan.
- **Exportación:** cada mueble en GLB, STL, OBJ o script `.pipe`, y la habitación entera en GLB.

| Atajo | Acción |
|---|---|
| Arrastrar mueble / aro naranja | Mover / girar (con Mayús, sin ajuste) |
| R, Mayús+R | Girar 15° |
| Flechas | Mover 5 cm (con Mayús, 1 cm) |
| Ctrl+Z, Ctrl+Y | Deshacer, rehacer |
| Ctrl+D, Supr | Duplicar, eliminar |
| Doble clic / Esc | Editar en el taller / volver |

El proyecto se guarda solo en `%AppData%\FurnitureHomeStudio`.

## El motor bob

[Bob 1.0.3](motor/) (licencia MIT) va dentro del `.exe` y se usa para los renders fotorrealistas y para generar
STL y OBJ con mallas cerradas comprobadas. Es un programa de Linux, así que en Windows necesita
[WSL](https://learn.microsoft.com/windows/wsl/install) (`wsl --install`). Sin WSL todo lo demás funciona igual:
STL y OBJ los genera la propia app, y la imagen que se guarda es la de la vista 3D.

## Desarrollo

Hace falta Go 1.22 o posterior y, para las pruebas, Node 22 en Linux.

```bash
go run . -serve -port 8123
```

```bash
node --test
```

```bash
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o dist/FurnitureHomeStudio.exe .
```

- `web/js/catalog.js`: los muebles. Cada uno devuelve sólidos neutros (`solids.js`) que sirven tanto para la vista 3D (`meshes.js`) como para bob (`pipe.js`).
- `web/js/studio.js`: escena, cámara y arrastre. `web/js/app.js`: interfaz.
- `main.go`, `engine.go`, `sistema_windows.go`: servidor local, bob y ventana.
- `winres/`: icono y manifiesto. Si cambian: `go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64`.
- `web/vendor`: three.js r170 (MIT).
