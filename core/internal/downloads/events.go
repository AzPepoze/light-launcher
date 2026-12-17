package downloads

import (
	"context"
	"time"

	"light-launcher/shell/common/urlx"
)

// EventProgress is the channel that carries download state and progress to the UI.
const EventProgress = "download-progress"

// ProgressEvent is pushed on EventProgress whenever a state changes and about four times a second while running.
type ProgressEvent struct {
	ID       int64   `json:"id"`
	State    State   `json:"state"`
	Received int64   `json:"received"`
	Total    int64   `json:"total"`
	Speed    float64 `json:"speed"`
	Error    string  `json:"error,omitempty"`
}

// SegmentView is one byte range of a running download. Size is the planned length in bytes.
type SegmentView struct {
	Size int64 `json:"size"`
	Done int64 `json:"done"`
}

// View is one download as the UI lists it. Request headers are left out on purpose.
type View struct {
	ID          int64   `json:"id"`
	GameID      int64   `json:"gameId"`
	URL         string  `json:"url"`
	Filename    string  `json:"filename"`
	Dest        string  `json:"dest"`
	State       State   `json:"state"`
	Error       string  `json:"error,omitempty"`
	Received    int64   `json:"received"`
	Total       int64   `json:"total"`
	Speed       float64 `json:"speed"`
	Connections int     `json:"connections"`
	Install     bool    `json:"install"`
	// ArchiveExists is false when the finished file is gone, so the UI can hide Install.
	ArchiveExists bool `json:"archiveExists"`
	// InstallDir is the game folder of a finished install, or empty.
	InstallDir string `json:"installDir"`
	// RateLimited is true while a total speed limit applies to a running download.
	RateLimited bool       `json:"rateLimited"`
	CreatedAt   time.Time  `json:"createdAt"`
	FinishedAt  *time.Time `json:"finishedAt,omitempty"`
	// The fields below are filled only while the download is running.
	ActiveConnections int        `json:"activeConnections"`
	ConnectionLimit   int        `json:"connectionLimit"`
	Host              string     `json:"host"`
	StartedAt         *time.Time `json:"startedAt,omitempty"`
	// RunReceived is the bytes fetched by this run. Bytes kept from earlier runs are left out.
	RunReceived  int64         `json:"runReceived"`
	RunStartedAt *time.Time    `json:"runStartedAt"`
	Segments     []SegmentView `json:"segments,omitempty"`
}

// viewLocked builds the view of one row, using live progress when the download is running.
func (m *Manager) viewLocked(d Download, now time.Time) View {
	v := View{
		ID:            d.ID,
		GameID:        d.GameID,
		URL:           d.URL,
		Filename:      d.Filename,
		Dest:          d.Dest,
		State:         d.State,
		Error:         d.Error,
		Received:      d.BytesDone,
		Total:         d.Size,
		Connections:   d.Connections,
		Install:       d.Install,
		ArchiveExists: fileExists(d.Dest),
		InstallDir:    d.InstallDir,
		CreatedAt:     d.CreatedAt,
	}
	if !d.FinishedAt.IsZero() {
		finished := d.FinishedAt
		v.FinishedAt = &finished
	}
	v.RateLimited = d.State == StateDownloading && m.settings.SpeedLimitKBps > 0
	if j := m.active[d.ID]; j != nil {
		p := j.progress(now)
		p.connections = min(p.connections, m.hosts.forURL(d.URL).Limit())
		v.Received, v.Total, v.Speed = p.received, p.total, p.speed
		fillRunning(&v, d, p)
	}
	return v
}

// fillRunning adds the details that only a running download has.
func fillRunning(v *View, d Download, p progress) {
	v.ActiveConnections = p.active
	v.ConnectionLimit = p.connections
	v.Host = urlx.HostOf(d.URL)
	v.Segments = segmentViews(p.segments)
	if !d.StartedAt.IsZero() {
		started := d.StartedAt
		v.StartedAt = &started
	}
	v.RunReceived = p.runReceived
	runStarted := p.runStarted
	v.RunStartedAt = &runStarted
}

// segmentViews converts segments to the size and done bytes the UI draws.
func segmentViews(segments []Segment) []SegmentView {
	out := make([]SegmentView, 0, len(segments))
	for _, seg := range segments {
		out = append(out, SegmentView{Size: seg.End - seg.Start, Done: seg.Done})
	}
	return out
}

// publishStateLocked sends the current state of a download to the UI.
func (m *Manager) publishStateLocked(ctx context.Context, id int64) {
	d, err := m.store.Get(ctx, id)
	if err != nil {
		return
	}
	v := m.viewLocked(d, time.Now())
	m.publish(ProgressEvent{
		ID:       id,
		State:    d.State,
		Received: v.Received,
		Total:    v.Total,
		Speed:    v.Speed,
		Error:    d.Error,
	})
}

func (m *Manager) publish(e ProgressEvent) {
	if m.events != nil {
		m.events.Emit(EventProgress, e)
	}
}
