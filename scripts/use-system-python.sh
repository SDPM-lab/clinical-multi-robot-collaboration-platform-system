# shellcheck shell=bash
# Source this before loading ROS. ROS nodes start with `#!/usr/bin/env python3`,
# so an activated virtualenv (VS Code activates .venv in new terminals) would
# replace the system interpreter and its numpy 1.x with the venv's numpy 2.x,
# which makes rmf_adapter segfault. The PPO scheduler is unaffected: the launch
# file runs it with .venv_rl/bin/python directly.

if [[ -n "${VIRTUAL_ENV:-}" ]]; then
    echo "Leaving virtualenv $VIRTUAL_ENV so ROS uses the system Python." >&2
    if declare -F deactivate >/dev/null; then
        deactivate
    else
        PATH=":$PATH:"
        PATH=${PATH//":$VIRTUAL_ENV/bin:"/:}
        PATH=${PATH#:}
        PATH=${PATH%:}
        export PATH
        unset VIRTUAL_ENV VIRTUAL_ENV_PROMPT
    fi
fi
