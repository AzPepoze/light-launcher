package plugins

import (
	"fmt"
	"strings"
	"unicode/utf8"

	"light-launcher/core/internal/logger"
)

// Limits for the setup guide text. A guide that breaks one is dropped with a warning.
const (
	maxGuideIntroChars = 600
	maxGuideBodyChars  = 1000
	maxGuideSteps      = 20
	maxGuideActions    = 4
	guideLinkPrefix    = "https://"
)

// keepValidGuide returns the guide when it is valid, or nil and a warning when it is not.
// A bad guide never stops the plugin from loading.
func keepValidGuide(pluginID string, guide *Guide, commands []CommandContribution) *Guide {
	if guide == nil {
		return nil
	}
	if err := validateGuide(*guide, commands); err != nil {
		logger.Warn("plugin:"+pluginID, "setup guide dropped: %v", err)
		return nil
	}
	return guide
}

func validateGuide(guide Guide, commands []CommandContribution) error {
	if utf8.RuneCountInString(guide.Intro) > maxGuideIntroChars {
		return fmt.Errorf("guide.intro must be at most %d characters", maxGuideIntroChars)
	}
	if err := validateGuideSteps("guide.steps", guide.Steps); err != nil {
		return err
	}
	if guide.Account == nil {
		return nil
	}
	if err := validateGuideAccount(*guide.Account, commands); err != nil {
		return err
	}
	return validateGuideSteps("guide.account.steps", guide.Account.Steps)
}

func validateGuideAccount(account GuideAccount, commands []CommandContribution) error {
	if utf8.RuneCountInString(account.Intro) > maxGuideIntroChars {
		return fmt.Errorf("guide.account.intro must be at most %d characters", maxGuideIntroChars)
	}
	return validateGuideActions(account.Actions, commands)
}

func validateGuideActions(actions []string, commands []CommandContribution) error {
	if len(actions) > maxGuideActions {
		return fmt.Errorf("guide.account.actions must have at most %d entries", maxGuideActions)
	}
	for _, action := range actions {
		if !hasCommand(commands, action) {
			return fmt.Errorf("guide.account.actions %q is not a command of this plugin", action)
		}
	}
	return nil
}

func hasCommand(commands []CommandContribution, id string) bool {
	for _, command := range commands {
		if command.ID == id {
			return true
		}
	}
	return false
}

func validateGuideSteps(field string, steps []GuideStep) error {
	if len(steps) > maxGuideSteps {
		return fmt.Errorf("%s must have at most %d steps", field, maxGuideSteps)
	}
	for i, step := range steps {
		if err := validateGuideStep(fmt.Sprintf("%s[%d]", field, i), step); err != nil {
			return err
		}
	}
	return nil
}

func validateGuideStep(field string, step GuideStep) error {
	if strings.TrimSpace(step.Title) == "" {
		return fmt.Errorf("%s.title must not be empty", field)
	}
	if utf8.RuneCountInString(step.Body) > maxGuideBodyChars {
		return fmt.Errorf("%s.body must be at most %d characters", field, maxGuideBodyChars)
	}
	if step.Link != "" && !strings.HasPrefix(step.Link, guideLinkPrefix) {
		return fmt.Errorf("%s.link must start with %s", field, guideLinkPrefix)
	}
	return nil
}
