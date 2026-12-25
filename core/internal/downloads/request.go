package downloads

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"
)

const (
	copyBufferSize   = 32 * 1024
	stallTimeout     = 30 * time.Second
	hostMessageLimit = 512
)

var errStalled = errors.New("download stalled: no data for 30 seconds")

// errRangeForbidden is a 403 on a piece. Hosts such as Pixeldrain send it when a free user opens too many connections.
var errRangeForbidden = errors.New("range request failed: HTTP 403")

// request is one GET. A ranged request wants bytes [from, end); an unranged one streams the whole body.
type request struct {
	url     string
	headers map[string]string
	ranged  bool
	from    int64
	end     int64
}

// fetch streams a response body into file. onWrite receives the byte count of every write.
func (t *transferer) fetch(ctx context.Context, rq request, file io.WriterAt, onWrite func(n int64)) error {
	reqCtx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)
	stall := time.AfterFunc(stallTimeout, func() { cancel(errStalled) })
	defer stall.Stop()

	res, err := t.send(reqCtx, rq)
	if err != nil {
		return failureOf(reqCtx, err)
	}
	defer res.Body.Close()
	if err := checkStatus(res, rq.ranged); err != nil {
		return err
	}
	err = t.copyBody(reqCtx, res.Body, rq, file, onWrite, func() { stall.Reset(stallTimeout) })
	return failureOf(reqCtx, err)
}

func (t *transferer) send(ctx context.Context, rq request) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rq.url, nil)
	if err != nil {
		return nil, err
	}
	for name, value := range rq.headers {
		req.Header.Set(name, value)
	}
	if rq.ranged {
		req.Header.Set("Range", fmt.Sprintf("bytes=%d-%d", rq.from, rq.end-1))
	}
	return t.client.Do(req)
}

// failureOf reports a stall instead of the generic cancel error that the body read returns.
func failureOf(ctx context.Context, err error) error {
	if err != nil && errors.Is(context.Cause(ctx), errStalled) {
		return errStalled
	}
	return err
}

func checkStatus(res *http.Response, ranged bool) error {
	switch {
	case res.StatusCode == http.StatusTooManyRequests || res.StatusCode == http.StatusServiceUnavailable:
		return &rateLimitError{retryAfter: parseRetryAfter(res.Header.Get("Retry-After"), time.Now())}
	case ranged && res.StatusCode == http.StatusForbidden:
		return rangeForbidden(res)
	case ranged && res.StatusCode != http.StatusPartialContent:
		return fmt.Errorf("range request failed: HTTP %d", res.StatusCode)
	case !ranged && res.StatusCode != http.StatusOK:
		return fmt.Errorf("HTTP %d", res.StatusCode)
	}
	return nil
}

// rangeForbidden wraps errRangeForbidden with the host's message, when it sent one.
func rangeForbidden(res *http.Response) error {
	message := hostMessage(res)
	if message == "" {
		return errRangeForbidden
	}
	return fmt.Errorf("%w: %s", errRangeForbidden, message)
}

// hostMessage returns the "message" field of a JSON error body, or "" when there is none.
// It reads at most hostMessageLimit bytes, so a large page is never buffered.
func hostMessage(res *http.Response) string {
	body, err := io.ReadAll(io.LimitReader(res.Body, hostMessageLimit))
	if err != nil {
		return ""
	}
	var payload struct {
		Message string `json:"message"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return ""
	}
	return payload.Message
}

// copyBody writes the body at its offsets, within the speed limit. A ranged copy stops at its end.
func (t *transferer) copyBody(ctx context.Context, body io.Reader, rq request, file io.WriterAt, onWrite func(int64), onActivity func()) error {
	buf := make([]byte, copyBufferSize)
	pos := rq.from
	for {
		if rq.ranged && pos >= rq.end {
			return nil
		}
		chunk := buf
		if rq.ranged {
			chunk = buf[:min(int64(len(buf)), rq.end-pos)]
		}
		n, readErr := body.Read(chunk)
		if n > 0 {
			if err := t.limiter.Wait(ctx, n); err != nil {
				return err
			}
			if _, err := file.WriteAt(chunk[:n], pos); err != nil {
				return err
			}
			pos += int64(n)
			onWrite(int64(n))
			onActivity()
		}
		if errors.Is(readErr, io.EOF) {
			break
		}
		if readErr != nil {
			return readErr
		}
	}
	if rq.ranged && pos < rq.end {
		return fmt.Errorf("short read (%d of %d bytes)", pos-rq.from, rq.end-rq.from)
	}
	return nil
}
