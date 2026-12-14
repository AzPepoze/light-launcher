package library

// coverRetryMigration records failed cover downloads, so a dead cover URL is retried with backoff
// instead of on every start.
var coverRetryMigration = migration{
	version: 6,
	statements: []string{
		`alter table games add column cover_failed_url text`,
		`alter table games add column cover_fail_count integer not null default 0`,
		`alter table games add column cover_retry_at text`,
	},
}
