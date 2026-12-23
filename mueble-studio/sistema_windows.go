package main

import (
	"context"
	_ "embed"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

const title = "Furniture & Home Studio"

var user32 = syscall.NewLazyDLL("user32.dll")

// fit limita una medida a la pantalla (0: ancho, 1: alto) dejando sitio a la barra de tareas.
func fit(want uint, metric uintptr) uint {
	n, _, _ := user32.NewProc("GetSystemMetrics").Call(metric)
	if n == 0 {
		return want
	}
	return min(want, uint(n)*9/10)
}

func openWindow(url, data string) {
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus: true,
		DataPath:  data,
		WindowOptions: webview2.WindowOptions{
			Title: title, Width: fit(1400, 0), Height: fit(880, 1), IconId: 1, Center: true,
		},
	})
	if w == nil {
		openInEdge(url, data)
		return
	}
	defer w.Destroy()
	w.SetSize(int(fit(900, 0)), int(fit(600, 1)), webview2.HintMin)
	const maximize = 3
	user32.NewProc("ShowWindow").Call(uintptr(w.Window()), maximize)
	w.Navigate(url)
	w.Run()
}

// openInEdge cubre los equipos sin el componente WebView2: Edge en modo aplicación.
func openInEdge(url, data string) {
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles")} {
		edge := filepath.Join(base, "Microsoft", "Edge", "Application", "msedge.exe")
		if base == "" {
			continue
		}
		if _, err := os.Stat(edge); err == nil {
			// Con carpeta de datos propia, el proceso vive tanto como la ventana.
			if exec.Command(edge, "--app="+url, "--user-data-dir="+data+"-edge", "--no-first-run").Run() == nil {
				return
			}
		}
	}
	message("No se pudo abrir la ventana. Instala «Microsoft Edge WebView2 Runtime» y vuelve a intentarlo.")
	os.Exit(1)
}

func message(text string) {
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString(title)
	user32.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x10)
}

func fatal(err error) {
	message(err.Error())
	os.Exit(1)
}

// Usa la tarjeta gráfica si hay una NVIDIA o AMD compatible y, si no, el procesador.
//
//go:embed motor/bob-gpu-windows-x86_64.exe
var bobBinary []byte

const bobName = "bob-" + bobVersion + ".exe"

func bobCommand(ctx context.Context, dir string, args ...string) *exec.Cmd {
	c := exec.CommandContext(ctx, filepath.Join(dir, bobName), args...)
	c.Dir = dir
	return hidden(c)
}

// openBrowser abre una dirección ya comprobada con el navegador predeterminado.
func openBrowser(url string) error {
	return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
}

const blenderExe = "blender.exe"

// hidden evita la ventana de consola de un programa auxiliar.
func hidden(c *exec.Cmd) *exec.Cmd {
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	return c
}

// blenderPlaces: instalador oficial, instalación solo para el usuario y Steam.
func blenderPlaces() []string {
	var out []string
	for _, base := range []string{os.Getenv("ProgramFiles"), filepath.Join(os.Getenv("LOCALAPPDATA"), "Programs")} {
		out = append(out, newest(filepath.Join(base, "Blender Foundation", "Blender*", blenderExe))...)
	}
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles")} {
		out = append(out, filepath.Join(base, "Steam", "steamapps", "common", "Blender", blenderExe))
	}
	return out
}

// documents pregunta a Windows por la carpeta Documentos, que puede estar en OneDrive.
func documents(data string) string {
	id := [16]byte{0xd0, 0x9a, 0xd3, 0xfd, 0x8f, 0x23, 0xaf, 0x46, 0xad, 0xb4, 0x6c, 0x85, 0x48, 0x03, 0x69, 0xc7}
	var p *uint16
	r, _, _ := syscall.NewLazyDLL("shell32.dll").NewProc("SHGetKnownFolderPath").Call(uintptr(unsafe.Pointer(&id)), 0, 0, uintptr(unsafe.Pointer(&p)))
	if r != 0 || p == nil {
		return data
	}
	defer syscall.NewLazyDLL("ole32.dll").NewProc("CoTaskMemFree").Call(uintptr(unsafe.Pointer(p)))
	return syscall.UTF16ToString(unsafe.Slice(p, 32768)[:length(p)])
}

func length(p *uint16) int {
	n := 0
	for *(*uint16)(unsafe.Add(unsafe.Pointer(p), n*2)) != 0 {
		n++
	}
	return n
}
