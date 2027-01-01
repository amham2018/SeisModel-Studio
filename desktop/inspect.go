//go:build windows && inspect

package main

import (
	"os"
	"path/filepath"
)

// Only in the copy that the automatic test looks into. Never in the published program.
var extra = []string{"--remote-debugging-port=9333"}

// Answers of the file dialogs and of the question at the end, because nobody is there to press the buttons.
func testAnswer(save bool, suggested string) []string {
	if save {
		return []string{filepath.Join(os.Getenv("SEISMODEL_TEST_FOLDER"), suggested)}
	}
	return []string{os.Getenv("SEISMODEL_TEST_FILE")}
}

func testClose() int { return 7 }
