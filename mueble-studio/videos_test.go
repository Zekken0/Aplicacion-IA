package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestVideos(t *testing.T) {
	s := &server{host: "127.0.0.1:1", data: t.TempDir(), engine: &engine{}, blender: newBlender(t.TempDir())}
	h := s.routes()
	pide := func(m, u, body string, c map[string]string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(m, "http://127.0.0.1:1"+u, strings.NewReader(body))
		for k, v := range c {
			r.Header.Set(k, v)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	id := "v0123456789abcdef01234567"
	mia, casa := map[string]string{"X-Studio": "1"}, map[string]string{"Sec-Fetch-Site": "same-origin", "Range": "bytes=2-4"}
	for _, q := range []struct {
		m, u string
		c    map[string]string
		code int
	}{{"PUT", "/api/video/" + id, nil, 403}, {"PUT", "/api/video/nada", mia, 400}, {"PUT", "/api/video/..%2F..%2Fx", mia, 400}, {"GET", "/video/" + id, casa, 404}, {"PUT", "/api/video/" + id, mia, 204}, {"GET", "/video/" + id, map[string]string{"Sec-Fetch-Site": "cross-site"}, 403}, {"GET", "/video/" + id, casa, http.StatusPartialContent}} {
		w := pide(q.m, q.u, "abcdefgh", q.c)
		if w.Code != q.code {
			t.Errorf("%s %s: %d, se esperaba %d", q.m, q.u, w.Code, q.code)
		}
		if q.code == http.StatusPartialContent && w.Body.String() != "cde" {
			t.Errorf("trozo %q", w.Body)
		}
	}
}
