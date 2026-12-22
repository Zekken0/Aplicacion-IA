package main

import (
	"bufio"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

//go:embed motor/blender.py
var blenderScript []byte

// blender localiza el Blender del equipo y le encarga trabajos sin abrir su ventana.
type blender struct {
	data     string
	mu       sync.Mutex
	path     string
	version  string
	progress string
	slot     chan struct{}
}

func newBlender(data string) *blender {
	return &blender{data: data, slot: make(chan struct{}, 1)}
}

var versionLine = regexp.MustCompile(`(?m)^Blender (\d+)\.(\d+)(\.\d+)?`)

// probe devuelve la versión de un ejecutable, o un error si no es un Blender que sirva.
func probe(path string) (string, error) {
	if name := strings.ToLower(filepath.Base(path)); name != "blender" && name != "blender.exe" {
		return "", errors.New("el archivo tiene que ser blender.exe")
	}
	if st, err := os.Stat(path); err != nil || st.IsDir() {
		return "", errors.New("no hay ningún Blender en esa ruta")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	out, _ := hidden(exec.CommandContext(ctx, path, "--background", "--factory-startup", "--version")).Output()
	m := versionLine.FindStringSubmatch(string(out))
	if m == nil {
		return "", errors.New("ese programa no respondió como Blender")
	}
	major, _ := strconv.Atoi(m[1])
	minor, _ := strconv.Atoi(m[2])
	if major < 4 || major == 4 && minor < 2 {
		return "", fmt.Errorf("tienes Blender %d.%d y hace falta la versión 4.2 o posterior", major, minor)
	}
	return m[1] + "." + m[2] + m[3], nil
}

func (b *blender) settings() string { return filepath.Join(b.data, "blender.txt") }

// find busca una vez y recuerda el resultado; si no lo encuentra, vuelve a mirar en la siguiente llamada.
func (b *blender) find() (string, string, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.path != "" {
		if _, err := os.Stat(b.path); err == nil {
			return b.path, b.version, nil
		}
		b.path = ""
	}
	var list []string
	if saved, err := os.ReadFile(b.settings()); err == nil {
		list = append(list, strings.TrimSpace(string(saved)))
	}
	list = append(list, blenderPlaces()...)
	if p, err := exec.LookPath("blender"); err == nil {
		list = append(list, p)
	}
	last := errors.New("")
	for _, p := range list {
		if _, err := os.Stat(p); err != nil {
			continue
		}
		v, err := probe(p)
		if err == nil {
			b.path, b.version = p, v
			return p, v, nil
		}
		last = err
	}
	return "", "", last
}

// newest expande un patrón de carpetas «Blender 5.3» y deja primero la versión más alta.
func newest(pattern string) []string {
	found, _ := filepath.Glob(pattern)
	number := regexp.MustCompile(`(\d+)\.(\d+)`)
	key := func(p string) int {
		m := number.FindStringSubmatch(filepath.Base(filepath.Dir(p)))
		if m == nil {
			return 0
		}
		a, _ := strconv.Atoi(m[1])
		c, _ := strconv.Atoi(m[2])
		return a*1000 + c
	}
	sort.SliceStable(found, func(i, j int) bool { return key(found[i]) > key(found[j]) })
	return found
}

func (b *blender) say(t string) { b.mu.Lock(); b.progress = t; b.mu.Unlock() }

// run ejecuta el guion en una carpeta propia y devuelve esa carpeta; quien llama la borra.
func (b *blender) run(ctx context.Context, body io.Reader) (dir string, err error) {
	path, _, err := b.find()
	if path == "" {
		return "", errors.New("no se encuentra Blender en este equipo")
	}
	select {
	case b.slot <- struct{}{}:
		defer func() { <-b.slot }()
	default:
		return "", errors.New("Blender ya está con otro trabajo; espera a que termine")
	}
	b.say("abriendo Blender")
	dir, err = os.MkdirTemp(b.data, "blender-")
	if err != nil {
		return "", err
	}
	defer func() {
		if err != nil {
			os.RemoveAll(dir)
		}
	}()
	f, err := os.Create(filepath.Join(dir, "entrada.zip"))
	if err != nil {
		return dir, err
	}
	_, err = io.Copy(f, body)
	f.Close()
	if err != nil {
		return dir, err
	}
	script := filepath.Join(dir, "blender.py")
	if err = os.WriteFile(script, blenderScript, 0o644); err != nil {
		return dir, err
	}
	ctx, cancel := context.WithTimeout(ctx, 30*time.Minute)
	defer cancel()
	cmd := hidden(exec.CommandContext(ctx, path, "--background", "--factory-startup", "-noaudio", "--python-exit-code", "3", "--python", script, "--", dir))
	cmd.WaitDelay = 3 * time.Second
	out, w := io.Pipe()
	cmd.Stdout, cmd.Stderr = w, w
	if err = cmd.Start(); err != nil {
		return dir, err
	}
	done := make(chan string)
	go func() {
		var tail []string
		sc := bufio.NewScanner(out)
		sc.Buffer(nil, 1<<20)
		for sc.Scan() {
			t := strings.TrimSpace(sc.Text())
			if s, ok := strings.CutPrefix(t, "FHS:"); ok {
				b.say(s)
			} else if strings.Contains(t, "Error") {
				tail = append(tail, t)
			}
		}
		io.Copy(io.Discard, out)
		done <- strings.Join(tail[max(0, len(tail)-2):], " · ")
	}()
	err = cmd.Wait()
	w.Close()
	tail := <-done
	if ctx.Err() != nil {
		err = errors.New("se canceló")
	} else if err != nil {
		err = errors.New("Blender se detuvo. " + tail)
	}
	return dir, err
}

func (s *server) blenderRoutes(api *http.ServeMux) {
	b := s.blender
	reply := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(v)
	}
	api.HandleFunc("GET /api/blender", func(w http.ResponseWriter, r *http.Request) {
		_, v, err := b.find()
		m := map[string]string{"version": v}
		if err != nil {
			m["aviso"] = err.Error()
		}
		reply(w, m)
	})
	// La ruta la escribe la persona: vale el .exe o la carpeta que lo contiene.
	api.HandleFunc("PUT /api/blender", func(w http.ResponseWriter, r *http.Request) {
		var q struct{ Ruta string }
		if json.NewDecoder(r.Body).Decode(&q) != nil {
			http.Error(w, "petición no válida", http.StatusBadRequest)
			return
		}
		p := strings.Trim(strings.TrimSpace(q.Ruta), `"`)
		if st, err := os.Stat(p); err == nil && st.IsDir() {
			p = filepath.Join(p, blenderExe)
		}
		if !filepath.IsAbs(p) {
			http.Error(w, "escribe la ruta completa de blender.exe", http.StatusUnprocessableEntity)
			return
		}
		v, err := probe(p)
		if err != nil {
			http.Error(w, err.Error(), http.StatusUnprocessableEntity)
			return
		}
		b.mu.Lock()
		b.path, b.version = p, v
		b.mu.Unlock()
		os.WriteFile(b.settings(), []byte(p), 0o644)
		reply(w, map[string]string{"version": v})
	})
	api.HandleFunc("GET /api/blender/progreso", func(w http.ResponseWriter, r *http.Request) {
		b.mu.Lock()
		t := b.progress
		b.mu.Unlock()
		reply(w, map[string]string{"texto": t})
	})
	api.HandleFunc("POST /api/blender", func(w http.ResponseWriter, r *http.Request) {
		dir, err := b.run(r.Context(), r.Body)
		if err != nil {
			http.Error(w, err.Error(), http.StatusUnprocessableEntity)
			return
		}
		defer os.RemoveAll(dir)
		rep, err := os.ReadFile(filepath.Join(dir, "informe.json"))
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		if len(rep) < 16000 {
			w.Header().Set("X-Bob-Report", string(rep))
		}
		w.Header().Set("Content-Type", "application/zip")
		http.ServeFile(w, r, filepath.Join(dir, "salida.zip"))
	})
	api.HandleFunc("POST /api/blender/abrir", func(w http.ResponseWriter, r *http.Request) {
		dir, err := b.run(r.Context(), r.Body)
		if err != nil {
			http.Error(w, err.Error(), http.StatusUnprocessableEntity)
			return
		}
		defer os.RemoveAll(dir)
		dst, err := s.keepBlend(filepath.Join(dir, "salida", "escena.blend"), r.URL.Query().Get("nombre"))
		if err == nil {
			path, _, _ := b.find()
			err = openBlend(path, dst)
		}
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		reply(w, map[string]string{"archivo": dst})
	})
}

var fileName = regexp.MustCompile(`^[a-z0-9-]{1,60}$`)

// keepBlend guarda la escena en Documentos con un nombre libre: nunca pisa algo que la persona haya editado.
func (s *server) keepBlend(src, name string) (string, error) {
	if !fileName.MatchString(name) {
		name = "casa"
	}
	dir := filepath.Join(documents(s.data), "Furniture & Home Studio")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	in, err := os.Open(src)
	if err != nil {
		return "", err
	}
	defer in.Close()
	for i := 1; ; i++ {
		p := filepath.Join(dir, name+".blend")
		if i > 1 {
			p = filepath.Join(dir, fmt.Sprintf("%s-%d.blend", name, i))
		}
		out, err := os.OpenFile(p, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
		if errors.Is(err, os.ErrExist) {
			continue
		}
		if err != nil {
			return "", err
		}
		_, err = io.Copy(out, in)
		if e := out.Close(); err == nil {
			err = e
		}
		return p, err
	}
}

func openBlend(path, file string) error {
	if os.Getenv("FHS_SIN_VENTANAS") != "" { // pruebas automáticas
		return nil
	}
	cmd := exec.Command(path, file)
	if err := cmd.Start(); err != nil {
		return err
	}
	go cmd.Wait()
	return nil
}
