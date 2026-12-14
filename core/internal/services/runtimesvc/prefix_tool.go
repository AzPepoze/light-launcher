package runtimesvc

import (
	"errors"
	"fmt"
	"os"

	"light-launcher/core/internal/config"
)

// runPrefixTool starts a Windows tool, such as an installer or config app, inside a prefix through umu-run.
func runPrefixTool(prefixPath string, toolName string, protonPath string) error {
	if toolName == "" {
		return errors.New("Tool name cannot be empty")
	}

	resolvedPrefix := config.ExpandPath(prefixPath)
	if err := ensurePrefixDir(resolvedPrefix); err != nil {
		return err
	}

	environment := prefixEnvironment(resolvedPrefix, protonPath)
	command, args := setsidCommand("umu-run", []string{toolName})
	if err := startDetached(command, args, environment); err != nil {
		return fmt.Errorf("Failed to launch prefix tool \"%s\": %s", toolName, err)
	}
	return nil
}

func ensurePrefixDir(resolvedPrefix string) error {
	if config.PathExists(resolvedPrefix) {
		return nil
	}
	return os.MkdirAll(resolvedPrefix, 0755)
}

// prefixEnvironment is the launcher environment plus the WINEPREFIX and Proton variables umu-run reads.
func prefixEnvironment(resolvedPrefix string, protonPath string) []string {
	environment := append(os.Environ(), "WINEPREFIX="+resolvedPrefix)
	if protonPath != "" {
		expandedProton := config.ExpandPath(protonPath)
		environment = append(environment,
			"PROTONPATH="+expandedProton,
			"UMU_PROTON_PATTERN="+config.BaseName(expandedProton),
		)
	}
	return environment
}
