package library

import "strings"

// knownEngine is one engine name the library stores, with the other spellings that mean it.
type knownEngine struct {
	name    string
	aliases []string
}

// knownEngines lists the stored engine names. Matching ignores case and surrounding spaces.
var knownEngines = []knownEngine{
	{name: "Ren'Py", aliases: []string{"renpy", "ren'py", "ren py"}},
	{name: "RPG Maker", aliases: []string{"rpgm", "rpg maker mv", "rpg maker mz", "rpg maker vx ace"}},
	{name: "Unity"},
	{name: "Unreal Engine", aliases: []string{"unreal", "ue4", "ue5"}},
	{name: "Godot", aliases: []string{"godot engine"}},
	{name: "GameMaker", aliases: []string{"gms"}},
	{name: "Construct"},
	{name: "LÖVE", aliases: []string{"love", "love2d"}},
	{name: "MonoGame"},
	{name: "PICO-8", aliases: []string{"pico8"}},
	{name: "Flash"},
	{name: "QSP"},
	{name: "HTML", aliases: []string{"html5"}},
	{name: "Java"},
	{name: "Wolf RPG", aliases: []string{"wolfrpg"}},
	{name: "TyranoBuilder", aliases: []string{"tyrano"}},
	{name: "Others", aliases: []string{"other"}},
}

// engineByKey maps each lower-case name and alias to its stored name.
var engineByKey = buildEngineByKey(knownEngines)

func buildEngineByKey(engines []knownEngine) map[string]string {
	byKey := make(map[string]string, len(engines))
	for _, engine := range engines {
		byKey[strings.ToLower(engine.name)] = engine.name
		for _, alias := range engine.aliases {
			byKey[strings.ToLower(alias)] = engine.name
		}
	}
	return byKey
}

// normalizeEngine returns the stored name for a raw engine value, or "" when it is not a known engine.
func normalizeEngine(raw string) string {
	return engineByKey[strings.ToLower(strings.TrimSpace(raw))]
}
