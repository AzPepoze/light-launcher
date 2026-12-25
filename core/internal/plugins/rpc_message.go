package plugins

import (
	"encoding/json"
	"fmt"
	"strings"

	"light-launcher/core/internal/contract"
)

// Error codes from schema/protocol.schema.json. The -32000 range belongs to the launcher.
const (
	CodeParseError       = -32700
	CodeInvalidRequest   = -32600
	CodeMethodNotFound   = -32601
	CodeInvalidParams    = -32602
	CodeInternal         = -32603
	CodePermissionDenied = -32001
	CodeCanceled         = -32002
	CodeTimeout          = -32003
	CodeRateLimited      = -32004
	CodeRemoteError      = -32005
	CodeNotModified      = -32006
	CodeInvalidCursor    = -32007
	CodeAuthRequired     = -32008
	CodeNotFound         = -32009
)

// cancelMethod is the notification that asks the other side to stop a request.
const cancelMethod = "cancel"

// maxLineBytes bounds one protocol line, so a broken plugin cannot exhaust memory.
const maxLineBytes = 32 << 20

// RPCError is a JSON-RPC error object. Its code is stable and safe to show to the UI.
type RPCError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
}

// problemData is the part of error.data that a plugin fills in to explain a failure.
type problemData struct {
	Reason string `json:"reason"`
	Hint   string `json:"hint"`
	Action string `json:"action"`
	URL    string `json:"url"`
}

// SourceProblem reads the plugin's explanation from error.data. The reason falls back to the code,
// and the message is the plugin's own sentence. Every RPC error is a problem, so the flag is always true.
func (e *RPCError) SourceProblem() (contract.SourceProblem, bool) {
	data := e.problemData()
	problem := contract.SourceProblem{
		Reason:  data.Reason,
		Message: e.Message,
		Hint:    data.Hint,
		Action:  allowedAction(data.Action),
		URL:     allowedURL(data.URL),
	}
	if problem.Reason == "" {
		problem.Reason = reasonForCode(e.Code)
	}
	return problem, true
}

// problemData decodes error.data. Data of the wrong shape counts as no explanation.
func (e *RPCError) problemData() problemData {
	var data problemData
	raw, err := json.Marshal(e.Data)
	if err != nil || json.Unmarshal(raw, &data) != nil {
		return problemData{}
	}
	return data
}

// allowedAction keeps only the fixes the app knows how to offer.
func allowedAction(action string) string {
	switch action {
	case contract.ActionOpenAccount, contract.ActionOpenSettings, contract.ActionRetry, contract.ActionOpenURL:
		return action
	}
	return ""
}

// allowedURL keeps only https links, so a plugin cannot open a local or script URL.
func allowedURL(url string) string {
	if strings.HasPrefix(url, "https://") {
		return url
	}
	return ""
}

// reasonForCode gives the reason for an error code that carries no reason of its own.
func reasonForCode(code int) string {
	switch code {
	case CodeAuthRequired:
		return contract.ReasonAuthRequired
	case CodePermissionDenied:
		return contract.ReasonPermissionDenied
	case CodeCanceled:
		return contract.ReasonCanceled
	case CodeTimeout:
		return contract.ReasonTimeout
	case CodeRateLimited:
		return contract.ReasonRateLimited
	case CodeRemoteError:
		return contract.ReasonRemoteError
	case CodeNotFound:
		return contract.ReasonNotFound
	case CodeInvalidParams:
		return contract.ReasonInvalidParams
	case CodeInvalidCursor:
		return contract.ReasonInvalidCursor
	}
	return contract.ReasonInternal
}

func (e *RPCError) Error() string {
	return fmt.Sprintf("%s (code %d)", e.Message, e.Code)
}

// ErrorCode gives the API layer a stable string for the numeric JSON-RPC code.
func (e *RPCError) ErrorCode() string {
	switch e.Code {
	case CodeMethodNotFound:
		return "method_not_found"
	case CodeInvalidParams, CodeInvalidRequest, CodeParseError:
		return "invalid_params"
	case CodePermissionDenied:
		return "permission_denied"
	case CodeCanceled:
		return "canceled"
	case CodeTimeout:
		return "timeout"
	case CodeRateLimited:
		return "rate_limited"
	case CodeAuthRequired:
		return "auth_required"
	case CodeNotFound:
		return "not_found"
	case CodeRemoteError:
		return "remote_error"
	case CodeNotModified:
		return "not_modified"
	default:
		return "plugin_error"
	}
}

// envelope is one JSON-RPC message. Requests have a method and an id, notifications have no id.
type envelope struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method,omitempty"`
	Params  json.RawMessage `json:"params,omitempty"`
	Result  json.RawMessage `json:"result,omitempty"`
	Error   *RPCError       `json:"error,omitempty"`
}
