package main

import "testing"

func TestCardName(t *testing.T) {
	for list, want := range map[string]string{
		"0      NVIDIA GeForce RTX 3060 (CUDA 12.4, 12 GB)  used by --gpu\ncpu    16 threads\n":                                                           "NVIDIA GeForce RTX 3060",
		"0      AMD Radeon(TM) Graphics (gfx1036, 2 GB)\n1      AMD Radeon RX 7800 XT (gfx1101, 16 GB)  used by --gpu\r\ncpu    16 threads\n": "AMD Radeon RX 7800 XT",
		"cpu    4 threads  used by --gpu\n": "", "": "",
	} {
		if got := cardName(list); got != want {
			t.Errorf("%q: %q, se esperaba %q", list, got, want)
		}
	}
}
