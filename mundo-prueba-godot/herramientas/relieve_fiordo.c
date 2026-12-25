// Relieve del fiordo: esculpe las montañas, las desgasta con lluvia y busca por dónde caen las cascadas.
//   gcc -O3 -fopenmp relieve_fiordo.c -o relieve_fiordo -lm && ./relieve_fiordo <carpeta de salida>
// Para las montañas sueltas de montanas/ se añade la forma: 1 cascadas, 2 nevada o 4 lago (con -DN=1024), o 3 fiordo (con -DN=1536).
// Escribe alturas.raw (float32), normal.ppm y mascara.ppm (R cascadas, G arroyos, B crestas y huecos).
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#ifndef N
#define N 2048
#endif
#define PASO 1.5625f // metros por casilla
#define LADO (N * PASO)
static float h[N * N], b[N * N], flujo[N * N], cas[N * N], tmp[N * N];
static int baja[N * N], orden[N * N];
static float cl(float x, float a, float c) { return x < a ? a : x > c ? c : x; }
static float ss(float a, float c, float x) { x = cl((x - a) / (c - a), 0, 1); return x * x * (3 - 2 * x); }
static float mezcla(float a, float c, float t) { return a + (c - a) * t; }
static unsigned rnd(unsigned x, unsigned y, unsigned s) { unsigned n = x * 374761393u + y * 668265263u + s * 2246822519u; n = (n ^ (n >> 13)) * 1274126177u; return n ^ (n >> 16); }
static float gr(int x, int y, float fx, float fy, unsigned s) { float a = rnd(x, y, s) * (6.2831853f / 4294967296.0f); return cosf(a) * fx + sinf(a) * fy; }
static float ruido(float x, float y, unsigned s) { // -1..1
	int i = floorf(x), j = floorf(y); float fx = x - i, fy = y - j, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
	return 1.5f * mezcla(mezcla(gr(i, j, fx, fy, s), gr(i + 1, j, fx - 1, fy, s), u), mezcla(gr(i, j + 1, fx, fy - 1, s), gr(i + 1, j + 1, fx - 1, fy - 1, s), u), v);
}
static float fbm(float x, float y, int o, unsigned s) { float a = 0, k = .5f; for (int i = 0; i < o; i++) { a += k * ruido(x, y, s + i); x = x * 2.03f + 17; y = y * 2.03f - 9; k *= .5f; } return a; }
static float cresta(float x, float y, int o, unsigned s) { float a = 0, k = .5f, w = 1; for (int i = 0; i < o; i++) { float r = 1 - fabsf(ruido(x, y, s + i)); r *= r; a += k * r * w; w = cl(r * 1.6f, 0, 1); x *= 2.05f; y *= 2.05f; k *= .5f; } return a; }

// eje del fiordo: baja del noroeste, rodea el valle y se pierde al este entre montañas
static const float EJE[][3] = {{-1900, 760, 150}, {-1250, 420, 160}, {-820, 330, 175}, {-520, 60, 185}, {-390, -170, 185}, {-180, -375, 185}, {120, -430, 195}, {390, -290, 185}, {520, -40, 180}, {800, 150, 170}, {1200, 60, 165}, {1900, -260, 160}};
#define NE (int)(sizeof EJE / sizeof *EJE)
static float curva(const float *a, const float *p, const float *q, const float *c, float t, int k) { return .5f * (2 * p[k] + (q[k] - a[k]) * t + (2 * a[k] - 5 * p[k] + 4 * q[k] - c[k]) * t * t + (3 * p[k] - a[k] - 3 * q[k] + c[k]) * t * t * t); }
static float eje[400][3]; static int neje;

static int forma = 0; // 0 = el valle
// Montañas sueltas: 1 y 2 son una muralla con la cara hacia +y; 3, un fiordo que serpentea entre macizos.
static float suelta(float x, float y) {
	float s = forma * 100, wx = x + 60 * fbm(x * .004f + s, y * .004f, 3, 11), wy = y + 60 * fbm(x * .004f + 40 + s, y * .004f, 3, 12), M = LADO / 2;
	float borde = fminf(M - fabsf(x), M - fabsf(y)) - 40 + 60 * fbm(x * .005f, y * .005f, 2, 21), grande = fbm(x * .0019f + s, y * .0019f, 2, 31), d, alto, ancho, suave = 0;
	if (forma == 4) { // lago entre colinas verdes, abierto por delante (+y)
		float q = hypotf(wx / 1.35f, wy - 210) - 185, bx = 70, by = -330, t = cl(((wx) * bx + (wy - 210) * (by - 210)) / (bx * bx + (by - 210) * (by - 210)), 0, 1);
		float llano = fminf(q, hypotf(wx - t * bx, wy - 210 - t * (by - 210)) - mezcla(150, 45, t)) - 24; // el valle sigue por detrás del lago
		if (q < 0) return fmaxf(q * .16f, -9);
		float delante = ss(250, 520, y) * ss(520, 330, fabsf(x)), detras = ss(-120, -330, y) * ss(330, 120, fabsf(x - 60));
		float H = (185 + 130 * grande) * (1 + .25f * detras), A = mezcla(250 + 120 * fbm(x * .004f, y * .004f, 2, 41), 120, detras), u = cl(llano / A, 0, 1);
		float h = 1.6f * ss(0, 14, q) + 1.6f * ss(20, 70, q) + H * powf(sinf(u * 1.5708f), 1.5f) * (1 - delante) + 7 * fbm(x * .012f, y * .012f, 4, 81) * ss(10, 90, llano);
		return mezcla(-14, h, ss(4, 210, borde));
	}
	if (forma < 3) {
		float largo = fmaxf(fabsf(wx) - (M - 330), 0), fondo = wy + 40; // cresta a lo largo de x
		d = 330 - hypotf(fondo > 0 ? fondo : fondo * 1.15f, largo * 1.1f) + 45 * fbm(x * .006f + s, y * .006f, 3, 51);
		alto = forma == 1 ? 255 + 110 * grande : 330 + 60 * grande; ancho = forma == 1 ? 285 : 250;
	} else {
		float eje = 210 * sinf(wy * .0042f + .5f) + 90 * sinf(wy * .0021f - 1), medio = 150 + 35 * sinf(wy * .006f);
		d = (fabsf(wx - eje) - medio) * .93f; alto = 330 + 170 * grande; ancho = 300 + 90 * fbm(x * .004f, y * .004f, 2, 41);
		suave = ss(0, 60, eje - wx) * ss(120, 420, y); // orilla con prados y granjas, al frente a la izquierda
	}
	if (d < 0) return fmaxf(d * .5f, -14);
	float t = cl(d / ancho, 0, 1), h = 5 * ss(0, 30, d) + alto * (t < .1f ? .4f * t : .04f + .96f * powf(sinf((t - .1f) / .9f * 1.5708f), forma == 1 ? 1.05f : 1.2f));
	float corte = ss(0, .16f, fabsf(ruido(x * .0026f + 3.3f + s, y * .0016f + 1.7f, 61)));
	h *= mezcla(1, mezcla(forma == 2 ? .9f : forma == 1 ? .8f : .6f, 1, corte), ss(60, 260, d));
	h += ss(.5f, 1, t) * (cresta(x * .0021f + s, y * .0021f, 3, 71) * (forma == 1 ? 60 : 90) - 20);
	if (forma == 3) h += ss(280, 700, d) * (60 + 110 * grande);
	h = mezcla(h, 4 * ss(0, 20, d) + .2f * d + 10 * fbm(x * .01f, y * .01f, 3, 81) * ss(20, 120, d) + ss(260, 620, d) * 150, suave);
	return mezcla(-14, h, ss(4, forma == 3 ? 190 : 60, borde));
}

static float base(float x, float y) {
	if (forma) return suelta(x, y);
	float wx = x + 46 * fbm(x * .0042f, y * .0042f, 3, 11), wy = y + 46 * fbm(x * .0042f + 40, y * .0042f, 3, 12);
	float cerca = ss(420, 200, hypotf(x, y)); wx = mezcla(wx, x + 9 * fbm(x * .02f, y * .02f, 2, 5), cerca); wy = mezcla(wy, y + 9 * fbm(x * .02f, y * .02f, 2, 6), cerca);
	float d = 1e9, lado = 1;
	for (int i = 0; i < neje - 1; i++) {
		float ax = eje[i][0], ay = eje[i][1], bx = eje[i + 1][0] - ax, by = eje[i + 1][1] - ay, t = cl(((wx - ax) * bx + (wy - ay) * by) / (bx * bx + by * by), 0, 1);
		float q = hypotf(wx - ax - t * bx, wy - ay - t * by) - mezcla(eje[i][2], eje[i + 1][2], t);
		if (q < d) { d = q; lado = bx * (wy - ay) - by * (wx - ax); }
	}
	float dentro = ss(-20, 20, lado); // 1 = orilla del valle
	float grande = fbm(x * .0016f, y * .0016f, 2, 31);
	// pared: orilla suave, ladera cada vez más empinada, cumbre ancha y redondeada
	float ancho = 330 + 150 * fbm(x * .0035f, y * .0035f, 2, 41), alto = 305 + 130 * grande;
	float D = d + 60 * fbm(x * .007f, y * .007f, 3, 51) * ss(20, 160, d);
	float t = cl(D / ancho, 0, 1.0f);
	float pared = 7 * ss(0, 40, d) + alto * (t < .12f ? .35f * t : .042f + .958f * powf(sinf((t - .12f) / .88f * 1.5708f), 1.18f));
	// valles colgados que parten la pared en macizos
	float corte = fabsf(ruido(x * .0021f + 3.3f, y * .0021f + 1.7f, 61)); corte = ss(.0f, .17f, corte);
	pared = mezcla(pared * .42f, pared, mezcla(1, corte, ss(60, 300, d)));
	pared += ss(.55f, 1.0f, t) * (cresta(x * .0017f, y * .0017f, 3, 71) * 105 - 25) + ss(300, 1100, d) * (75 + 110 * grande);
	// lado del valle: llano, y al sur laderas verdes que suben a la montaña
	float sx = fmaxf(fabsf(x) - 150, 0), sy = fmaxf(y - 118, 0), ds = hypotf(sx * .55f, sy) + 26 * fbm(x * .008f, y * .008f, 3, 81) - 34;
	float valle = 2.4f + 1.6f * fbm(x * .011f, y * .011f, 3, 91);
	float sur = valle + 92 * powf(cl(ds / 330, 0, 1), 1.25f) + 9 * fbm(x * .012f, y * .012f, 4, 95) * ss(0, 90, ds) + ss(300, 620, ds) * (alto * .95f + cresta(x * .0017f, y * .0017f, 3, 71) * 100);
	float orilla = d < 60 ? 2.6f * ss(0, 26, d) + .06f * fmaxf(d - 10, 0) : 5.6f + (d - 60) * .75f;
	orilla = mezcla(orilla, pared, ss(230, 420, fabsf(x) + 40 * grande)); // lejos del valle, las mismas paredes
	float interior = fminf(sur, orilla + 0.02f * d), r = mezcla(pared, interior, dentro);
	if (d < 0) r = -fminf(38, -d * mezcla(.95f, .22f + .7f * ss(-20, -60, d), dentro));
	return r;
}

static void lluvia(int gotas) { // erosión hidráulica gota a gota
	int R = 3; float pes[49], s = 0; int off[49][2], n = 0;
	for (int y = -R; y <= R; y++) for (int x = -R; x <= R; x++) { float w = R - hypotf(x, y); if (w > 0) { pes[n] = w; off[n][0] = x; off[n][1] = y; n++; s += w; } }
	for (int i = 0; i < n; i++) pes[i] /= s;
#pragma omp parallel for schedule(dynamic, 4096)
	for (int g = 0; g < gotas; g++) {
		float px = 5 + (N - 11) * (rnd(g, 1, 7) / 4294967296.0f), py = 5 + (N - 11) * (rnd(g, 2, 9) / 4294967296.0f), dx = 0, dy = 0, v = 1, a = 1, sed = 0;
		for (int k = 0; k < 90; k++) {
			int ix = px, iy = py, c = iy * N + ix; float u = px - ix, w = py - iy, h0 = h[c], h1 = h[c + 1], h2 = h[c + N], h3 = h[c + N + 1];
			float gx = (h1 - h0) * (1 - w) + (h3 - h2) * w, gy = (h2 - h0) * (1 - u) + (h3 - h1) * u, z = h0 * (1 - u) * (1 - w) + h1 * u * (1 - w) + h2 * (1 - u) * w + h3 * u * w;
			if (z < 1.5f) break;
			dx = dx * .08f - gx * .92f; dy = dy * .08f - gy * .92f; float l = hypotf(dx, dy); if (l < 1e-5f) break; dx /= l; dy /= l;
			px += dx; py += dy; if (px < 5 || py < 5 || px > N - 6 || py > N - 6) break;
			int jx = px, jy = py, e = jy * N + jx; float U = px - jx, W = py - jy, zn = h[e] * (1 - U) * (1 - W) + h[e + 1] * U * (1 - W) + h[e + N] * (1 - U) * W + h[e + N + 1] * U * W, dz = zn - z;
			float cap = fmaxf(-dz, .02f) * v * a * 3.2f;
			if (sed > cap || dz > 0) { float q = dz > 0 ? fminf(dz, sed) : (sed - cap) * .25f; sed -= q; h[c] += q * (1 - u) * (1 - w); h[c + 1] += q * u * (1 - w); h[c + N] += q * (1 - u) * w; h[c + N + 1] += q * u * w; }
			else { float q = fminf((cap - sed) * .28f, -dz); sed += q; for (int i = 0; i < n; i++) h[c + off[i][1] * N + off[i][0]] -= q * pes[i]; }
			v = sqrtf(fmaxf(v * v - dz * 3.0f, .01f)); if (v > 6) v = 6; a *= .985f;
		}
	}
}

static void difumina(float *s, float *d, int r) { // caja, dos ejes
#pragma omp parallel for
	for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { float a = 0; for (int k = -r; k <= r; k += 2) { int q = x + k; q = q < 0 ? 0 : q >= N ? N - 1 : q; a += s[y * N + q]; } tmp[y * N + x] = a / (r + 1); }
#pragma omp parallel for
	for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { float a = 0; for (int k = -r; k <= r; k += 2) { int q = y + k; q = q < 0 ? 0 : q >= N ? N - 1 : q; a += tmp[q * N + x]; } d[y * N + x] = a / (r + 1); }
}

// montículo para rellenar hoyos y saber hacia dónde corre el agua
static int mont[N * N], nm; static char visto[N * N];
static void mete(int c) { int i = nm++; while (i) { int p = (i - 1) / 2; if (b[mont[p]] <= b[c]) break; mont[i] = mont[p]; i = p; } mont[i] = c; }
static int saca(void) { int r = mont[0], c = mont[--nm], i = 0; for (;;) { int k = 2 * i + 1; if (k >= nm) break; if (k + 1 < nm && b[mont[k + 1]] < b[mont[k]]) k++; if (b[mont[k]] >= b[c]) break; mont[i] = mont[k]; i = k; } mont[i] = c; return r; }

int main(int n, char **a) {
	char ruta[600]; const char *dir = n > 1 ? a[1] : "."; forma = n > 2 ? atoi(a[2]) : 0;
	for (int i = 0; i < NE - 1; i++) for (int k = 0; k < 24; k++) for (int c = 0; c < 3; c++) eje[i * 24 + k][c] = curva(EJE[i ? i - 1 : 0], EJE[i], EJE[i + 1], EJE[i + 2 < NE ? i + 2 : i + 1], k / 24.0f, c);
	neje = (NE - 1) * 24;
#pragma omp parallel for schedule(dynamic, 16)
	for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) h[y * N + x] = base((x + .5f) * PASO - LADO / 2, (y + .5f) * PASO - LADO / 2);
	// estratos: repisas de roca en las paredes
#pragma omp parallel for
	for (int i = 0; i < N * N; i++) if (h[i] > 20) { float x = (i % N) * PASO, y = (i / N) * PASO, e = h[i] + 9 * fbm(x * .009f, y * .009f, 3, 101); h[i] += (forma == 4 ? .3f : 1.3f) * sinf(e * .21f) * ss(20, 80, h[i]) + 2.2f * fbm(x * .035f, y * .035f, 3, 111); }
	lluvia((int)((forma == 4 ? 350000.0 : 1000000.0) * N * N / (2048.0 * 2048.0)));
	difumina(h, b, 2); // cumbres gastadas por el hielo: más suaves cuanto más arriba
	for (int i = 0; i < N * N; i++) if (h[i] > 2) h[i] = mezcla(h[i], b[i], .35f + .6f * (forma ? .75f : 1) * ss(200, 330, h[i]));
	memcpy(b, h, sizeof h); // direcciones de agua
	for (int i = 0; i < N * N; i++) { int x = i % N, y = i / N; baja[i] = -1; if (h[i] < .3f || !x || !y || x == N - 1 || y == N - 1) { visto[i] = 1; mete(i); } }
	int no = 0; while (nm) { int c = saca(); orden[no++] = c; int x = c % N, y = c / N; for (int k = 0; k < 9; k++) { int X = x + k % 3 - 1, Y = y + k / 3 - 1, e = Y * N + X; if (X < 0 || Y < 0 || X >= N || Y >= N || visto[e]) continue; visto[e] = 1; baja[e] = c; b[e] = fmaxf(b[e], b[c] + 1e-4f); mete(e); } }
	for (int i = 0; i < N * N; i++) flujo[i] = 1;
	for (int i = no - 1; i >= 0; i--) if (baja[orden[i]] >= 0) flujo[baja[orden[i]]] += flujo[orden[i]];
	// cascadas: los arroyos con más agua que llegan al fiordo, bien separados
	int fin[400], nf = 0;
	for (int v = 0; v < (forma == 4 ? 0 : 26); v++) {
		int mejor = -1; float mv = forma ? 900 : 1500;
		for (int i = 0; i < N * N; i++) if (h[i] > 1.5f && baja[i] >= 0 && h[baja[i]] <= 1.5f && flujo[i] > mv) {
			float x = (i % N + .5f) * PASO - LADO / 2, y = (i / N + .5f) * PASO - LADO / 2; if (forma ? forma < 3 && y < 0 : hypotf(x, y) < 330 || hypotf(x, y) > 1250) continue;
			int ok = 1; for (int k = 0; k < nf; k++) if (hypotf(fin[k] % N - i % N, fin[k] / N - i / N) * PASO < (forma ? 70 : 105)) ok = 0;
			if (ok) { mv = flujo[i]; mejor = i; }
		}
		if (mejor < 0) break;
		fin[nf++] = mejor; float total = flujo[mejor]; int c = mejor, largo = 0;
		while (c >= 0) {
			float r = mezcla(1.0f, 2.3f, ss(total * .1f, total, flujo[c])); int x = c % N, y = c / N;
			for (int Y = -4; Y <= 4; Y++) for (int X = -4; X <= 4; X++) { int e = (y + Y) * N + x + X; float w = ss(r + .7f, r - .5f, hypotf(X, Y)); if (w > cas[e]) cas[e] = w; }
			int sig = -1; float m = fmaxf(total * .06f, 260); for (int k = 0; k < 9; k++) { int e = (y + k / 3 - 1) * N + x + k % 3 - 1; if (e != c && baja[e] == c && flujo[e] > m) { m = flujo[e]; sig = e; } } c = sig; largo++;
		}
		printf("cascada %d en (%.0f, %.0f) caudal %.0f largo %d\n", nf, (mejor % N + .5f) * PASO - LADO / 2, (mejor / N + .5f) * PASO - LADO / 2, total, largo);
	}
	difumina(h, b, 14); float mx = -1e9; for (int i = 0; i < N * N; i++) mx = fmaxf(mx, h[i]); printf("altura máxima %.0f m\n", mx);
	snprintf(ruta, 600, "%s/alturas.raw", dir); FILE *f = fopen(ruta, "wb"); fwrite(h, 4, N * N, f); fclose(f);
	unsigned char *o = malloc(N * N * 3), *m = malloc(N * N * 3);
#pragma omp parallel for
	for (int i = 0; i < N * N; i++) {
		int x = i % N, y = i / N, l = x ? i - 1 : i, r = x < N - 1 ? i + 1 : i, u = y ? i - N : i, d = y < N - 1 ? i + N : i;
		float gx = (h[l] - h[r]) / (2 * PASO), gz = (h[u] - h[d]) / (2 * PASO), k = 1 / sqrtf(gx * gx + gz * gz + 1);
		o[i * 3] = 127.5f + 127.5f * gx * k; o[i * 3 + 1] = 127.5f + 127.5f * gz * k; o[i * 3 + 2] = 255 * k;
		m[i * 3] = 255 * cas[i]; m[i * 3 + 1] = 255 * ss(3.0f, 8.5f, logf(flujo[i])); m[i * 3 + 2] = cl(127.5f + (h[i] - b[i]) * 11, 0, 255);
	}
	snprintf(ruta, 600, "%s/normal.ppm", dir); f = fopen(ruta, "wb"); fprintf(f, "P6 %d %d 255\n", N, N); fwrite(o, 3, N * N, f); fclose(f);
	snprintf(ruta, 600, "%s/mascara.ppm", dir); f = fopen(ruta, "wb"); fprintf(f, "P6 %d %d 255\n", N, N); fwrite(m, 3, N * N, f); fclose(f);
}
