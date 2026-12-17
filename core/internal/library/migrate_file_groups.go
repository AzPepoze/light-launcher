package library

// fileGroupsMigration keeps the variant label and the downloader support of each saved file.
var fileGroupsMigration = migration{
	version: 9,
	statements: []string{
		`alter table game_files add column group_name text not null default ''`,
		`alter table game_files add column resolvable integer not null default 0`,
	},
}
