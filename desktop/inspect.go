//go:build windows && inspect

package main

// Only in the copy that the automatic test looks into. Never in the published program.
var extra = []string{"--remote-debugging-port=9333"}
