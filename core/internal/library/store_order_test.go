package library

import "testing"

func TestOrderByHonoursTheSentDirection(t *testing.T) {
	tests := []struct {
		name   string
		filter Filter
		want   string
	}{
		{"title ascending", Filter{Sort: "title", Order: "asc"}, "title collate nocase ASC, id ASC"},
		{"title descending", Filter{Sort: "title", Order: "desc"}, "title collate nocase DESC, id DESC"},
		{"added ascending", Filter{Sort: "added", Order: "asc"}, "added_at ASC, id ASC"},
		{"added descending", Filter{Sort: "added", Order: "desc"}, "added_at DESC, id DESC"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := orderBy(tt.filter); got != tt.want {
				t.Fatalf("orderBy(%+v) = %q, want %q", tt.filter, got, tt.want)
			}
		})
	}
}

func TestOrderByDefaultsWhenNoOrderIsSent(t *testing.T) {
	tests := []struct {
		name   string
		filter Filter
		want   string
	}{
		{"title defaults to ascending", Filter{Sort: "title"}, "title collate nocase ASC, id ASC"},
		{"added defaults to descending", Filter{Sort: "added"}, "added_at DESC, id DESC"},
		{"lastPlayed defaults to descending", Filter{Sort: "lastPlayed"}, "coalesce(last_played_at, '') DESC, id DESC"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := orderBy(tt.filter); got != tt.want {
				t.Fatalf("orderBy(%+v) = %q, want %q", tt.filter, got, tt.want)
			}
		})
	}
}
