package plugins

import (
	"errors"
	"fmt"
	"testing"

	"light-launcher/core/internal/contract"
)

func TestSourceProblemReadsPluginData(t *testing.T) {
	rpcErr := &RPCError{Code: CodeAuthRequired, Message: "F95 Zone sign-in is missing.", Data: map[string]any{
		"reason": "auth_required",
		"hint":   "Sign in to F95 Zone.",
		"action": "openAccount",
		"url":    "https://f95zone.to/login/",
	}}
	problem, ok := rpcErr.SourceProblem()
	want := contract.SourceProblem{
		Reason:  "auth_required",
		Message: "F95 Zone sign-in is missing.",
		Hint:    "Sign in to F95 Zone.",
		Action:  "openAccount",
		URL:     "https://f95zone.to/login/",
	}
	if !ok || problem != want {
		t.Errorf("problem = %+v (ok %v), want %+v", problem, ok, want)
	}
}

func TestSourceProblemTakesReasonFromCodeWithoutData(t *testing.T) {
	cases := map[int]string{
		CodeAuthRequired:     contract.ReasonAuthRequired,
		CodePermissionDenied: contract.ReasonPermissionDenied,
		CodeCanceled:         contract.ReasonCanceled,
		CodeTimeout:          contract.ReasonTimeout,
		CodeRateLimited:      contract.ReasonRateLimited,
		CodeRemoteError:      contract.ReasonRemoteError,
		CodeNotFound:         contract.ReasonNotFound,
		CodeInvalidParams:    contract.ReasonInvalidParams,
		CodeInvalidCursor:    contract.ReasonInvalidCursor,
		CodeInternal:         contract.ReasonInternal,
		-32999:               contract.ReasonInternal,
	}
	for code, want := range cases {
		problem, _ := (&RPCError{Code: code, Message: "text"}).SourceProblem()
		if problem.Reason != want || problem.Message != "text" {
			t.Errorf("code %d: problem = %+v, want reason %q and the message", code, problem, want)
		}
	}
}

func TestSourceProblemDropsUnknownActionAndNonHTTPSURL(t *testing.T) {
	cases := []struct {
		name       string
		data       map[string]any
		wantAction string
		wantURL    string
	}{
		{"unknown action", map[string]any{"action": "runScript"}, "", ""},
		{"http url", map[string]any{"action": "openUrl", "url": "http://f95zone.to/"}, "openUrl", ""},
		{"https url", map[string]any{"action": "openUrl", "url": "https://f95zone.to/"}, "openUrl", "https://f95zone.to/"},
		{"file url", map[string]any{"url": "file:///etc/passwd"}, "", ""},
	}
	for _, tc := range cases {
		problem, _ := (&RPCError{Code: CodeRemoteError, Message: "x", Data: tc.data}).SourceProblem()
		if problem.Action != tc.wantAction || problem.URL != tc.wantURL {
			t.Errorf("%s: action %q url %q, want %q %q", tc.name, problem.Action, problem.URL, tc.wantAction, tc.wantURL)
		}
	}
}

func TestSourceProblemIgnoresDataOfWrongShape(t *testing.T) {
	problem, _ := (&RPCError{Code: CodeTimeout, Message: "slow", Data: "invalid_cursor"}).SourceProblem()
	if problem.Reason != contract.ReasonTimeout {
		t.Errorf("reason = %q, want the code's reason %q", problem.Reason, contract.ReasonTimeout)
	}
}

func TestProblemOfFindsWrappedRPCError(t *testing.T) {
	wrapped := fmt.Errorf("call failed: %w", &RPCError{Code: CodeNotFound, Message: "gone"})
	problem, ok := contract.ProblemOf(wrapped)
	if !ok || problem.Reason != contract.ReasonNotFound {
		t.Errorf("problem = %+v (ok %v), want not_found", problem, ok)
	}
	if _, ok := contract.ProblemOf(errors.New("plain")); ok {
		t.Errorf("a plain error has no problem")
	}
}

func TestErrorCodeNotFound(t *testing.T) {
	if got := (&RPCError{Code: CodeNotFound}).ErrorCode(); got != "not_found" {
		t.Errorf("ErrorCode = %q, want not_found", got)
	}
}
