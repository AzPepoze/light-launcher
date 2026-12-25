package library

// filesErrorMigration shipped to dev databases before the problem shape existed; kept so version 8 has a known start.
var filesErrorMigration = migration{
	version: 7,
	statements: []string{
		`alter table games add column files_error text`,
		`alter table games add column files_auth_required integer not null default 0`,
	},
}

// filesProblemMigration keeps the list-files failure so the game page can show it without a plugin call.
var filesProblemMigration = migration{
	version: 8,
	statements: []string{
		`alter table games add column files_problem text`,
		`alter table games drop column files_error`,
		`alter table games drop column files_auth_required`,
	},
}
