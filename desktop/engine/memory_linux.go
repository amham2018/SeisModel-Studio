package engine

import (
	"fmt"
	"os"
	"strings"
)

// For the tests on Linux.
func memory() (total, free float64) {
	text, _ := os.ReadFile("/proc/meminfo")
	for _, l := range strings.Split(string(text), "\n") {
		var v float64
		if n, _ := fmt.Sscanf(l, "MemTotal: %f", &v); n == 1 {
			total = v * 1024
		}
		if n, _ := fmt.Sscanf(l, "MemAvailable: %f", &v); n == 1 {
			free = v * 1024
		}
	}
	return
}
