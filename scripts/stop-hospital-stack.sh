#!/usr/bin/env bash
# Stop every hospital simulation process owned by this user, including
# orphans left behind when an earlier launch was interrupted (fleet_manager,
# hospital_fleet_adapter and hospital_rosbridge_ws_adapter often survive
# Ctrl+C and keep ports 9090/22013 bound). Safe to run when nothing is running.
#
# The backend (5100) and frontend dev server are never touched.
set -uo pipefail

# Command-line fragments that identify processes of the hospital stack.
patterns=(
    'ros2 launch my_hospital_rmf'
    '/install/my_hospital_rmf/'               # installed hospital nodes, fleet_manager config, world file
    'hospital_ppo_scheduler.py'
    '__ns:=/hospital_robot_[0-9]'             # per-robot Nav2, robot_state_publisher, twist_stamper
    'gazebo-vnc-fullscreen.config'            # Gazebo GUI opened by open-gazebo-vnc.sh
    'rmf_traffic_ros2/rmf_traffic_schedule'
    'rmf_traffic_ros2/rmf_traffic_blockade'
    'rmf_task_ros2/rmf_task_dispatcher'
    'rmf_fleet_adapter/mutex_group_supervisor'
    'rmf_fleet_adapter/door_supervisor'
    'rmf_demos_fleet_adapter/fleet_manager'
    'rosbridge_server/rosbridge_websocket'
    'ros_gz_bridge/bridge_node'
    'nav2_map_server/map_server'
    'lifecycle_manager_map'
)
# Ports the stack listens on. Whatever still holds them after the sweep is ours.
ports=(9090 9091 5050 22013)

protected=" $$ $PPID "

find_pids() {
    local pattern pid
    for pattern in "${patterns[@]}"; do
        pgrep -u "$UID" -f -- "$pattern" || true
    done | sort -un | while read -r pid; do
        [[ "$protected" == *" $pid "* ]] || echo "$pid"
    done
}

port_pids() {
    local port
    for port in "${ports[@]}"; do
        ss -ltnpH "sport = :$port" 2>/dev/null | grep -o 'pid=[0-9]*' | cut -d= -f2
    done | sort -un
}

wait_gone() {
    local deadline=$((SECONDS + $1))
    while ((SECONDS < deadline)); do
        [[ -z "$(find_pids)" ]] && return 0
        sleep 0.5
    done
    return 1
}

if [[ "${1:-}" == --dry-run ]]; then
    pids=$(find_pids)
    [[ -n "$pids" ]] && ps -o pid,etime,args -p "$(tr '\n' ',' <<<"$pids" | sed 's/,$//')" | cut -c1-160
    echo "ports ${ports[*]} held by: $(port_pids | tr '\n' ' ')"
    exit 0
fi

pids=$(find_pids)
if [[ -z "$pids" && -z "$(port_pids)" ]]; then
    echo 'No hospital simulation processes were running.'
    exit 0
fi

echo "Stopping $(wc -w <<<"$pids") leftover hospital simulation process(es)..."
# Let launch shut its children down first, then terminate, then kill.
pgrep -u "$UID" -f 'ros2 launch my_hospital_rmf' | xargs -r kill -INT 2>/dev/null
wait_gone 8 || { find_pids | xargs -r kill -TERM 2>/dev/null; wait_gone 5; } \
    || find_pids | xargs -r kill -KILL 2>/dev/null

held=$(port_pids)
if [[ -n "$held" ]]; then
    # Only reclaim ports from this user's processes.
    for pid in $held; do
        [[ "$(ps -o uid= -p "$pid" 2>/dev/null | tr -d ' ')" == "$UID" ]] && kill -KILL "$pid" 2>/dev/null
    done
    sleep 1
fi

remaining=$(port_pids)
if [[ -n "$remaining" ]]; then
    echo "Ports ${ports[*]} are still in use by:" >&2
    ps -o pid,user,args -p "$(tr '\n' ',' <<<"$remaining" | sed 's/,$//')" >&2
    exit 1
fi
echo 'Hospital simulation environment is clean.'
