//go:build windows && !inspect

package main

var extra []string

func testAnswer(bool, string) []string { return nil }

func testClose() int { return 0 }
