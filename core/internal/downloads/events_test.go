package downloads

import (
	"context"
	"testing"
	"time"
)

func TestViewOfRunningDownloadShowsSegmentsAndLimits(t *testing.T) {
	m := newTestManager(t, nil, t.TempDir(), Settings{})
	row := Download{ID: 7, URL: "https://files.example.test/a.zip?token=secret", State: StateDownloading}
	j := newJob(row, nil)
	j.setLayout(1000, `"v1"`, planSegments(1000, 4))
	j.cancel = func() {}
	j.addBytes(0, 10)
	m.active[row.ID] = j

	if err := j.gateRef().Acquire(context.Background()); err != nil {
		t.Fatal(err)
	}
	started := time.Unix(1_700_000_100, 0)
	row.StartedAt = started
	v := m.viewLocked(row, time.Now())

	if v.ActiveConnections != 1 {
		t.Errorf("active connections = %d, want 1", v.ActiveConnections)
	}
	if v.ConnectionLimit != 4 {
		t.Errorf("connection limit = %d, want 4", v.ConnectionLimit)
	}
	if v.Host != "files.example.test" {
		t.Errorf("host = %q, want the host without the query", v.Host)
	}
	if v.StartedAt == nil || !v.StartedAt.Equal(started) {
		t.Errorf("started at = %v, want %v", v.StartedAt, started)
	}
	if len(v.Segments) != 4 {
		t.Fatalf("segments = %d, want 4", len(v.Segments))
	}
	if v.Segments[0].Done != 10 {
		t.Errorf("first segment = %+v, want 10 done", v.Segments[0])
	}
	var total int64
	for _, seg := range v.Segments {
		total += seg.Size
	}
	if total != 1000 {
		t.Errorf("segment sizes sum to %d, want 1000", total)
	}
}

func TestViewOfNotRunningDownloadLeavesLiveFieldsZero(t *testing.T) {
	m := newTestManager(t, nil, t.TempDir(), Settings{})
	v := m.viewLocked(Download{ID: 8, URL: "https://files.example.test/a.zip", State: StateDone, StartedAt: time.Unix(1, 0)}, time.Now())

	if v.ActiveConnections != 0 || v.ConnectionLimit != 0 || v.Host != "" || v.StartedAt != nil || v.Segments != nil {
		t.Errorf("not running view has live data: %+v", v)
	}
}

func TestViewKeepsPlannedConnectionsWhenHostHalvesTheLimit(t *testing.T) {
	m := newTestManager(t, nil, t.TempDir(), Settings{})
	row := Download{ID: 9, URL: "https://files.example.test/b.zip", State: StateDownloading, Connections: 8}
	j := newJob(row, nil)
	j.cancel = func() {}
	j.setLayout(1000, "", planSegments(1000, 8))
	j.gateRef().OnRateLimit()
	m.active[row.ID] = j

	v := m.viewLocked(row, time.Now())
	if v.Connections != 8 {
		t.Errorf("connections = %d, want the planned 8", v.Connections)
	}
	if v.ConnectionLimit != 4 {
		t.Errorf("connection limit = %d, want 4", v.ConnectionLimit)
	}
}

func TestViewLimitIsCappedByHostLimit(t *testing.T) {
	m := newTestManager(t, nil, t.TempDir(), Settings{HostConnections: 4})
	row := Download{ID: 10, URL: "https://files.example.test/c.zip", State: StateDownloading, Connections: 8}
	j := newJob(row, nil)
	j.cancel = func() {}
	j.setLayout(1000, "", planSegments(1000, 8))
	m.active[row.ID] = j

	v := m.viewLocked(row, time.Now())
	if v.Connections != 8 {
		t.Errorf("connections = %d, want the planned 8", v.Connections)
	}
	if v.ConnectionLimit != 4 {
		t.Errorf("connection limit = %d, want the host limit 4", v.ConnectionLimit)
	}
}

func TestViewRunReceivedExcludesBytesFromEarlierRuns(t *testing.T) {
	m := newTestManager(t, nil, t.TempDir(), Settings{})
	row := Download{ID: 11, URL: "https://files.example.test/d.zip", State: StateDownloading, Connections: 1}
	j := newJob(row, nil)
	j.cancel = func() {}
	segments := planSegments(1000, 1)
	segments[0].Done = 600
	j.setLayout(1000, "", segments)
	j.addBytes(0, 100)
	m.active[row.ID] = j

	v := m.viewLocked(row, time.Now())
	if v.Received != 700 {
		t.Errorf("received = %d, want 700", v.Received)
	}
	if v.RunReceived != 100 {
		t.Errorf("run received = %d, want 100 (600 were kept from an earlier run)", v.RunReceived)
	}
	if v.RunStartedAt == nil || v.RunStartedAt.IsZero() {
		t.Errorf("run started at = %v, want the run start", v.RunStartedAt)
	}
}
