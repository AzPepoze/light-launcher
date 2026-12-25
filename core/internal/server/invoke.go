package server

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"light-launcher/core/internal/api"
	"light-launcher/core/internal/contract"
	"light-launcher/core/internal/logger"
)

const (
	maxInvokeBody = 1 << 20
	invokeTimeout = 60 * time.Second
)

type invokeRequest struct {
	Method  string          `json:"method"`
	Payload json.RawMessage `json:"payload"`
}

// timeoutFor returns the limit for one UI method: its own, when it registered one, else the default.
func (s *server) timeoutFor(method string) time.Duration {
	if timeout := s.cfg.Router.TimeoutOf(method); timeout > 0 {
		return timeout
	}
	return invokeTimeout
}

// handleInvoke runs one UI method. Handler errors travel in the envelope with HTTP 200;
// the HTTP status is only for malformed requests.
func (s *server) handleInvoke(w http.ResponseWriter, r *http.Request) {
	var req invokeRequest
	if !decodeBody(w, r, maxInvokeBody, &req) {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), s.timeoutFor(req.Method))
	defer cancel()

	data, err := s.cfg.Router.Dispatch(ctx, req.Method, req.Payload)
	if err != nil {
		logger.Warn("api", "%q failed: %v", req.Method, err)
		writeJSON(w, http.StatusOK, envelope{Error: err.Error(), Code: api.ErrorCodeOf(err), Fields: api.FieldErrorsOf(err), Problem: sourceProblemOf(err)})
		return
	}
	writeJSON(w, http.StatusOK, envelope{Success: true, Data: data})
}

// sourceProblemOf returns the source problem in err for the envelope, or nil when err has none.
func sourceProblemOf(err error) *contract.SourceProblem {
	problem, ok := contract.ProblemOf(err)
	if !ok {
		return nil
	}
	return &problem
}
