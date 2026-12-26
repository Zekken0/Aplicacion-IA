// Furniture & Home Studio: ventana nativa que muestra la interfaz de web/ servida desde el propio ejecutable.
package main

import (
	"embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
)

//go:embed web
var webFS embed.FS

const maxBody = 96 << 20 // los renders llevan sus texturas

type server struct {
	host    string // 127.0.0.1:puerto, el único Host aceptado
	data    string // carpeta de datos del usuario
	engine  *engine
	blender *blender
	mu      sync.Mutex
}

func main() {
	serve := flag.Bool("serve", false, "solo servidor, sin ventana (desarrollo)")
	port := flag.Int("port", 0, "puerto local (0: el que esté libre)")
	flag.Parse()

	base, err := os.UserConfigDir()
	if err != nil {
		base = os.TempDir()
	}
	dir := filepath.Join(base, "FurnitureHomeStudio")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		fatal(err)
	}
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", *port))
	if err != nil {
		fatal(err)
	}
	s := &server{host: ln.Addr().String(), data: dir, engine: newEngine(dir), blender: newBlender(dir)}
	url := "http://" + s.host + "/"
	if *serve {
		fmt.Println(url)
		log.Fatal(http.Serve(ln, s.routes()))
	}
	go http.Serve(ln, s.routes())
	openWindow(url, filepath.Join(dir, "WebView2"))
}

func (s *server) routes() http.Handler {
	// Windows puede tener estos tipos mal en el registro, y un módulo con otro tipo no carga.
	mime.AddExtensionType(".js", "text/javascript; charset=utf-8")
	mime.AddExtensionType(".css", "text/css; charset=utf-8")
	web, _ := fs.Sub(webFS, "web")
	api := http.NewServeMux()
	api.HandleFunc("GET /api/status", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"bob": s.engine.ready(), "tarjeta": s.engine.card})
	})
	for path, name := range map[string]string{"/api/project": "proyecto.json", "/api/library": "biblioteca.json"} {
		file := filepath.Join(s.data, name)
		api.HandleFunc("GET "+path, s.getFile(file))
		api.HandleFunc("PUT "+path, s.putFile(file))
	}
	api.HandleFunc("PUT /api/video/{id}", s.putVideo)
	api.HandleFunc("POST /api/export", s.export)
	api.HandleFunc("POST /api/render", s.render)
	api.HandleFunc("POST /api/open", s.open)
	s.blenderRoutes(api)

	mux := http.NewServeMux()
	// La cabecera propia obliga a una petición previa CORS, que nunca se concede:
	// ninguna página abierta en el navegador puede usar esta API.
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Studio") == "" {
			http.Error(w, "prohibido", http.StatusForbidden)
			return
		}
		limit := int64(maxBody)
		if strings.HasPrefix(r.URL.Path, "/api/video/") {
			limit = maxVideo
		}
		r.Body = http.MaxBytesReader(w, r.Body, limit)
		api.ServeHTTP(w, r)
	})
	mux.HandleFunc("GET /video/{id}", s.getVideo)
	mux.Handle("/", http.FileServerFS(web))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != s.host {
			http.Error(w, "prohibido", http.StatusForbidden)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		mux.ServeHTTP(w, r)
	})
}

// getFile devuelve un documento guardado, o 204 si todavía no existe.
func (s *server) getFile(file string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		b, err := os.ReadFile(file)
		if errors.Is(err, fs.ErrNotExist) {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(b)
	}
}

// putFile escribe en un archivo aparte y lo renombra, para no dejar el documento a medias.
func (s *server) putFile(file string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		b, err := io.ReadAll(r.Body)
		if err != nil || !json.Valid(b) {
			http.Error(w, "documento no válido", http.StatusBadRequest)
			return
		}
		s.mu.Lock()
		defer s.mu.Unlock()
		tmp := file + ".tmp"
		if err = os.WriteFile(tmp, b, 0o644); err == nil {
			err = os.Rename(tmp, file)
		}
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

type job struct {
	Script string            `json:"script"`
	Format string            `json:"format"`
	Files  map[string][]byte `json:"files"` // texturas, en base64
}

func readJob(w http.ResponseWriter, r *http.Request) (j job, ok bool) {
	if err := json.NewDecoder(r.Body).Decode(&j); err != nil || j.Script == "" {
		http.Error(w, "petición no válida", http.StatusBadRequest)
		return j, false
	}
	for name := range j.Files {
		if len(j.Files) > 60 || !textureName.MatchString(name) {
			http.Error(w, "textura no válida", http.StatusBadRequest)
			return j, false
		}
	}
	return j, true
}

var textureName = regexp.MustCompile(`^t[a-z0-9]{1,40}\.(hdr|obj)$`)

// Páginas que la aplicación puede abrir en el navegador del equipo.
var pages = map[string]bool{"polyhaven.com": true, "ambientcg.com": true, "3dtextures.me": true, "www.sharetextures.com": true, "www.blender.org": true}

func (s *server) open(w http.ResponseWriter, r *http.Request) {
	var q struct {
		URL string `json:"url"`
	}
	err := json.NewDecoder(r.Body).Decode(&q)
	u, perr := url.Parse(q.URL)
	if err != nil || perr != nil || u.Scheme != "https" || !pages[u.Host] || u.User != nil {
		http.Error(w, "página no admitida", http.StatusBadRequest)
		return
	}
	if err := openBrowser(u.String()); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) export(w http.ResponseWriter, r *http.Request) {
	j, ok := readJob(w, r)
	if !ok {
		return
	}
	if j.Format != "stl" && j.Format != "obj" && j.Format != "glb" {
		http.Error(w, "formato no admitido", http.StatusBadRequest)
		return
	}
	s.reply(w, r, j, "modelo."+j.Format, "--scene", "--out")
}

func (s *server) render(w http.ResponseWriter, r *http.Request) {
	if j, ok := readJob(w, r); ok {
		s.reply(w, r, j, "render.png", "--render")
	}
}

func (s *server) reply(w http.ResponseWriter, r *http.Request, j job, file string, args ...string) {
	out, report, err := s.engine.run(r.Context(), j, file, args...)
	if err != nil {
		http.Error(w, err.Error(), http.StatusUnprocessableEntity)
		return
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	if len(report) < 16000 {
		w.Header().Set("X-Bob-Report", report)
	}
	w.Write(out)
}
