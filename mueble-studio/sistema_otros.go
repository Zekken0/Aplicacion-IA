//go:build !windows

package main

import (
	"context"
	_ "embed"
	"fmt"
	"log"
	"os/exec"
	"path/filepath"
)

// Fuera de Windows no hay ventana propia: se usa el navegador (desarrollo y pruebas).
func openWindow(url, _ string) {
	fmt.Println("Abre", url)
	select {}
}

func fatal(err error) { log.Fatal(err) }

//go:embed motor/bob-linux-x86_64
var bobBinary []byte

const bobName = "bob-" + bobVersion

func bobCommand(ctx context.Context, dir string, args ...string) *exec.Cmd {
	c := exec.CommandContext(ctx, filepath.Join(dir, bobName), args...)
	c.Dir = dir
	return c
}

// openBrowser abre una dirección ya comprobada con el navegador predeterminado.
func openBrowser(url string) error { return exec.Command("xdg-open", url).Start() }

const blenderExe = "blender"

func hidden(c *exec.Cmd) *exec.Cmd { return c }

func blenderPlaces() []string { return newest("/opt/blender*/blender") }

func documents(data string) string { return data }
