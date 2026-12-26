// Vídeos de los televisores: se guardan aparte del proyecto porque pesan demasiado para ir dentro.
package main

import (
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
)

const maxVideo = 2 << 30

var videoName = regexp.MustCompile(`^v[a-f0-9]{24}$`)

func (s *server) videoFile(id string) (string, bool) {
	return filepath.Join(s.data, "videos", id), videoName.MatchString(id)
}

// putVideo guarda el archivo según llega, sin tenerlo entero en memoria.
func (s *server) putVideo(w http.ResponseWriter, r *http.Request) {
	file, ok := s.videoFile(r.PathValue("id"))
	if !ok {
		http.Error(w, "nombre no válido", http.StatusBadRequest)
		return
	}
	if _, err := os.Stat(file); err == nil { // el nombre sale del contenido: ya está
		w.WriteHeader(http.StatusNoContent)
		return
	}
	err := os.MkdirAll(filepath.Dir(file), 0o755)
	var f *os.File
	if err == nil {
		f, err = os.CreateTemp(filepath.Dir(file), "nuevo-*")
	}
	if err == nil {
		_, err = io.Copy(f, r.Body)
		err = errors.Join(err, f.Close())
		if err == nil {
			err = os.Rename(f.Name(), file)
		}
		if err != nil {
			os.Remove(f.Name())
		}
	}
	if err != nil {
		http.Error(w, "No se ha podido guardar el vídeo: "+err.Error(), http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// getVideo lo sirve por trozos. La etiqueta <video> no manda la cabecera propia, así que se comprueba de dónde viene.
func (s *server) getVideo(w http.ResponseWriter, r *http.Request) {
	file, ok := s.videoFile(r.PathValue("id"))
	if !ok || r.Header.Get("Sec-Fetch-Site") != "same-origin" {
		http.Error(w, "prohibido", http.StatusForbidden)
		return
	}
	f, err := os.Open(file)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "video/mp4") // el navegador mira el contenido para saber cuál es
	http.ServeContent(w, r, "", st.ModTime(), f)
}
