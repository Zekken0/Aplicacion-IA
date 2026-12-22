package main

import (
	"context"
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

func bobPossible() bool {
	_, err := exec.LookPath("wsl.exe")
	return err == nil
}

func bobCommand(ctx context.Context, dir string, args ...string) *exec.Cmd {
	c := exec.CommandContext(ctx, "wsl.exe", append([]string{"--cd", dir, "-e", "./" + bobName}, args...)...)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000} // sin consola
	return c
}

// openBrowser abre una dirección ya comprobada con el navegador predeterminado.
func openBrowser(url string) error {
	return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
}
