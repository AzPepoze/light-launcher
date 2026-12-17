package contract

import "errors"

// Reasons say what kind of source failure happened. The UI picks its text from the reason.
const (
	ReasonAuthRequired     = "auth_required"
	ReasonPermissionDenied = "permission_denied"
	ReasonCanceled         = "canceled"
	ReasonTimeout          = "timeout"
	ReasonRateLimited      = "rate_limited"
	ReasonRemoteError      = "remote_error"
	ReasonNotFound         = "not_found"
	ReasonInvalidParams    = "invalid_params"
	ReasonInvalidCursor    = "invalid_cursor"
	ReasonInternal         = "internal"
)

// Actions are the fixes a plugin may offer. The app owns the label and what each one does.
const (
	ActionOpenAccount  = "openAccount"
	ActionOpenSettings = "openSettings"
	ActionRetry        = "retry"
	ActionOpenURL      = "openUrl"
)

// SourceProblem is a source failure the UI can explain. Message is one short sentence without fix steps.
type SourceProblem struct {
	Reason  string `json:"reason"`
	Message string `json:"message"`
	Hint    string `json:"hint,omitempty"`
	Action  string `json:"action,omitempty"`
	URL     string `json:"url,omitempty"`
}

// ErrAuthRequired means the source needs a sign-in or an API key before it can answer.
var ErrAuthRequired = errors.New("the source needs a sign-in or an API key")

type problemCarrier interface {
	SourceProblem() (SourceProblem, bool)
}

// ProblemOf returns the source problem held by err, if any.
func ProblemOf(err error) (SourceProblem, bool) {
	var carrier problemCarrier
	if errors.As(err, &carrier) {
		return carrier.SourceProblem()
	}
	return SourceProblem{}, false
}
