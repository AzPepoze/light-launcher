package library

import (
	"context"
	"errors"
	"testing"

	"light-launcher/core/internal/contract"
)

// problemError is a plugin error that carries its SourceProblem, as a plugin's RPC error does.
type problemError struct {
	problem contract.SourceProblem
}

func (e *problemError) Error() string {
	return e.problem.Message
}

func (e *problemError) SourceProblem() (contract.SourceProblem, bool) {
	return e.problem, true
}

func signInProblem() contract.SourceProblem {
	return contract.SourceProblem{
		Reason:  contract.ReasonAuthRequired,
		Message: "F95 Zone sign-in is missing.",
		Hint:    "Sign in to F95 Zone to list downloads.",
		Action:  contract.ActionOpenAccount,
		URL:     "https://f95zone.to/login/",
	}
}

// filesSources is a fake plugin whose fetch works and whose resolveFiles answer comes from resolve.
func filesSources(resolve func() (any, error)) *fakeSources {
	return &fakeSources{
		infos: refreshInfo(),
		replies: map[string]func(params any) (any, error){
			methodParseRef:     func(any) (any, error) { return ParsedRef{Kind: "game", ID: "42"}, nil },
			methodFetchGame:    func(any) (any, error) { return fetchGameReply{Game: refreshedDTO()}, nil },
			methodResolveFiles: func(any) (any, error) { return resolve() },
		},
	}
}

func TestRefreshGameFilesStoresPluginProblem(t *testing.T) {
	ctx := context.Background()
	problem := signInProblem()
	lib := openTestLibrary(t, Options{Sources: filesSources(func() (any, error) {
		return nil, &problemError{problem: problem}
	})})
	game := upsertF95Game(t, lib, "42", "Game")

	detail, err := lib.RefreshGameFiles(ctx, game.ID)
	if err != nil {
		t.Fatalf("RefreshGameFiles: %v, want the refresh to succeed with the problem saved", err)
	}
	if detail.FilesProblem == nil || *detail.FilesProblem != problem {
		t.Errorf("files problem = %+v, want %+v", detail.FilesProblem, problem)
	}
}

func TestRefreshGameFilesStoresInternalProblemForPlainError(t *testing.T) {
	ctx := context.Background()
	lib := openTestLibrary(t, Options{Sources: filesSources(func() (any, error) {
		return nil, errors.New("disk on fire")
	})})
	game := upsertF95Game(t, lib, "42", "Game")

	detail, err := lib.RefreshGameFiles(ctx, game.ID)
	if err != nil {
		t.Fatalf("RefreshGameFiles: %v", err)
	}
	want := contract.SourceProblem{Reason: contract.ReasonInternal, Message: "disk on fire"}
	if detail.FilesProblem == nil || *detail.FilesProblem != want {
		t.Errorf("files problem = %+v, want %+v", detail.FilesProblem, want)
	}
}

func TestSuccessfulRefreshClearsFilesProblem(t *testing.T) {
	ctx := context.Background()
	failing := true
	lib := openTestLibrary(t, Options{Sources: filesSources(func() (any, error) {
		if failing {
			return nil, &problemError{problem: signInProblem()}
		}
		return filesReply{Files: []contract.FileCandidate{{ID: "win", Label: "Windows", URL: "https://files.example/w.zip", Kind: "direct"}}}, nil
	})})
	game := upsertF95Game(t, lib, "42", "Game")
	if _, err := lib.RefreshGameFiles(ctx, game.ID); err != nil {
		t.Fatalf("first refresh: %v", err)
	}

	failing = false
	detail, err := lib.RefreshGameFiles(ctx, game.ID)
	if err != nil {
		t.Fatalf("second refresh: %v", err)
	}
	if detail.FilesProblem != nil {
		t.Errorf("files problem = %+v, want nil after a working refresh", detail.FilesProblem)
	}
}

func TestAddFromURLStoresSignInProblem(t *testing.T) {
	ctx := context.Background()
	problem := signInProblem()
	lib := openTestLibrary(t, Options{Sources: filesSources(func() (any, error) {
		return nil, &problemError{problem: problem}
	})})

	game, err := lib.AddFromURL(ctx, "https://f95.example/threads/42")
	if err != nil {
		t.Fatalf("AddFromURL: %v", err)
	}
	if game.FilesProblem == nil || *game.FilesProblem != problem {
		t.Errorf("files problem = %+v, want %+v", game.FilesProblem, problem)
	}
}
