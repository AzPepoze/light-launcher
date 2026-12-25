package browserassist

import (
	"io"
	"os/exec"
	"time"

	"light-launcher/core/internal/shellio"
)

// stderrWaitDelay bounds how long Wait waits for stderr to close when a helper of the killed shell still holds it.
const stderrWaitDelay = 3 * time.Second

// Process is one running shell, as the assist service sees it.
type Process interface {
	Stdout() io.Reader
	Kill() error
	Wait() error
}

// Starter starts the shell binary. Tests replace it with a fake.
type Starter interface {
	Start(bin string, args []string) (Process, error)
}

type execStarter struct{}

func (execStarter) Start(bin string, args []string) (Process, error) {
	cmd := exec.Command(bin, args...)
	finishStderr := shellio.RelayStderr(cmd)
	cmd.WaitDelay = stderrWaitDelay
	configureProcess(cmd)
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		finishStderr()
		return nil, err
	}
	if err := cmd.Start(); err != nil {
		finishStderr()
		return nil, err
	}
	return &execProcess{cmd: cmd, stdout: stdout, finishStderr: finishStderr}, nil
}

type execProcess struct {
	cmd          *exec.Cmd
	stdout       io.ReadCloser
	finishStderr func()
}

func (p *execProcess) Stdout() io.Reader { return p.stdout }

func (p *execProcess) Kill() error { return killProcess(p.cmd) }

func (p *execProcess) Wait() error {
	err := p.cmd.Wait()
	p.finishStderr()
	return err
}
