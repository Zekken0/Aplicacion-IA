package main

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

//go:embed motor/bob-linux-x86_64
var bobBinary []byte

const bobName = "bob-1.0.3"

// engine ejecuta bob. En Linux directamente; en Windows a través de WSL, si está instalado.
type engine struct {
	dir   string
	once  sync.Once
	works bool
	slot  chan struct{} // un trabajo cada vez: bob ya usa todos los núcleos
}

func newEngine(data string) *engine {
	e := &engine{dir: filepath.Join(data, "motor"), slot: make(chan struct{}, 1)}
	go e.ready() // en segundo plano: WSL puede tardar en despertar
	return e
}

func (e *engine) ready() bool {
	e.once.Do(func() {
		if !bobPossible() || os.MkdirAll(e.dir, 0o755) != nil {
			return
		}
		p := filepath.Join(e.dir, bobName)
		if old, err := os.ReadFile(p); err != nil || !bytes.Equal(old, bobBinary) {
			if os.WriteFile(p, bobBinary, 0o755) != nil {
				return
			}
		}
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()
		out, err := bobCommand(ctx, e.dir, "version").Output()
		e.works = err == nil && strings.HasPrefix(string(out), "bob ")
	})
	return e.works
}

func (e *engine) run(ctx context.Context, j job, file string, args ...string) ([]byte, string, error) {
	if !e.ready() {
		return nil, "", errors.New("el motor bob no está disponible en este equipo")
	}
	select {
	case e.slot <- struct{}{}:
		defer func() { <-e.slot }()
	case <-ctx.Done():
		return nil, "", ctx.Err()
	}
	ctx, cancel := context.WithTimeout(ctx, 15*time.Minute)
	defer cancel()
	out := filepath.Join(e.dir, file)
	os.Remove(out)
	defer os.Remove(out)
	for name, data := range j.Files { // nombres ya validados en readJob
		p := filepath.Join(e.dir, name)
		defer os.Remove(p)
		if err := os.WriteFile(p, data, 0o644); err != nil {
			return nil, "", err
		}
	}

	// Rutas relativas a e.dir: valen igual en Linux y dentro de WSL.
	cmd := bobCommand(ctx, e.dir, append(append([]string{"eval", "--json"}, args...), file, "-")...)
	cmd.Stdin = strings.NewReader(j.Script)
	cmd.WaitDelay = 3 * time.Second
	var stdout bytes.Buffer
	cmd.Stdout = &stdout
	runErr := cmd.Run()
	if ctx.Err() != nil {
		return nil, "", ctx.Err()
	}
	var rep struct {
		OK    bool   `json:"ok"`
		Error string `json:"error"`
	}
	if json.Unmarshal(stdout.Bytes(), &rep) != nil {
		return nil, "", errors.New("bob no respondió como se esperaba")
	}
	if !rep.OK || runErr != nil {
		return nil, "", errors.New("bob: " + rep.Error)
	}
	b, err := os.ReadFile(out)
	return b, strings.TrimSpace(stdout.String()), err
}
