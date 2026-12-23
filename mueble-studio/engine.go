package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const bobVersion = "1.2.1"

// engine ejecuta bob, que va dentro del programa: uno para cada sistema (sistema_*.go).
type engine struct {
	dir   string
	once  sync.Once
	works bool
	card  string        // tarjeta gráfica con la que calcula la luz; vacía si usa el procesador
	slot  chan struct{} // un trabajo cada vez: bob ya usa todos los núcleos
}

func newEngine(data string) *engine {
	e := &engine{dir: filepath.Join(data, "motor"), slot: make(chan struct{}, 1)}
	go e.ready() // en segundo plano: el antivirus puede tardar en revisarlo
	return e
}

func (e *engine) ready() bool {
	e.once.Do(func() {
		if len(bobBinary) == 0 || os.MkdirAll(e.dir, 0o755) != nil {
			return
		}
		p := filepath.Join(e.dir, bobName)
		if old, err := os.ReadFile(p); err != nil || !bytes.Equal(old, bobBinary) {
			if os.WriteFile(p, bobBinary, 0o755) != nil {
				return
			}
		}
		os.Remove(filepath.Join(e.dir, "bob-1.0.3")) // el de versiones anteriores de la aplicación
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()
		out, err := bobCommand(ctx, e.dir, "version").Output()
		e.works = err == nil && strings.Contains(string(out), bobVersion)
		if e.works {
			list, _ := bobCommand(ctx, e.dir, "devices").Output()
			e.card = cardName(string(list))
		}
	})
	return e.works
}

// cardName saca de `bob devices` el nombre de la tarjeta elegida: "0      NVIDIA … (…)  used by --gpu".
func cardName(list string) string {
	for _, l := range strings.Split(list, "\n") {
		l = strings.TrimSpace(l)
		if n, rest, ok := strings.Cut(l, " "); ok && n != "" && strings.Trim(n, "0123456789") == "" && strings.HasSuffix(l, "used by --gpu") {
			name, _, _ := strings.Cut(strings.TrimSuffix(rest, "used by --gpu"), " (")
			return strings.TrimSpace(name)
		}
	}
	return ""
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
