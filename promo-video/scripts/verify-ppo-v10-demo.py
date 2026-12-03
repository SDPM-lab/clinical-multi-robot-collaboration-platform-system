"""Verify the film scenario using the production encoder and action mask, without ROS."""
import ast
from datetime import datetime
import json
from pathlib import Path
import sys
from hashlib import sha256

video = Path(__file__).resolve().parents[1]
project = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(project))
sys.path.insert(0, str(project / "experiments/fleet_sizing"))

from experiments.fleet_sizing.models import RobotState, TaskState
from experiments.fleet_sizing.nav_graph import NavGraph
from experiments.fleet_sizing.travel_time import TravelTimeModel
from experiments.fleet_sizing.rl.action_mask import ActionMaskBuilder
from sb3_contrib import MaskablePPO
from experiments.fleet_sizing.rl.observation import ObservationEncoder, BATTERY_LAYOUT

scheduler = project / "ros2_ws/src/my_hospital_rmf/scripts/hospital_ppo_scheduler.py"
tree = ast.parse(scheduler.read_text())
names = {"LOGICAL_ROBOT_IDS", "ROBOT_TYPES", "ROBOT_CAPABILITIES"}
defs = {node.targets[0].id: ast.literal_eval(node.value) for node in tree.body
        if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name) and node.targets[0].id in names}
capture = json.loads((video/"src/task-creation-v6-capture.json").read_text())["task"]
assert capture["taskCode"] == "T0002" and capture["status"] == "pending" and not capture["assignedRobot"]
assert capture["priority"] == "high"
clock = datetime.fromisoformat(capture["scheduledAt"].replace("Z","+00:00")).timestamp()
task = TaskState(capture["id"], capture["taskType"], capture["source"], capture["destination"], 2, clock, 0.0)
ids = defs["LOGICAL_ROBOT_IDS"]
locations = ["pharmacy", "ward_a_2", "pharmacy", "ward_a_2", "ward_a_2", "ward_a_2", "ward_a_2"]
batteries = [.72, .59, .86, .72, .51, .64, .69]
robots = [RobotState(key, defs["ROBOT_TYPES"][key], defs["ROBOT_CAPABILITIES"][defs["ROBOT_TYPES"][key]],
                     locations[i], status="charging" if key.startswith("W") else "idle",
                     battery_soc=batteries[i]) for i,key in enumerate(ids)]
graph = NavGraph()
travel = TravelTimeModel(nav_graph=graph).get_travel_time_mean
inputs = dict(robots=robots,task=task,tasks_by_id={task.task_id:task},current_time_s=clock,travel_time_fn=travel)
mask = ActionMaskBuilder(ids).build(**inputs, enable_battery_model=True)
observation = ObservationEncoder(ids, layout=BATTERY_LAYOUT, approach_time_scale_s=600.0).encode(**inputs)
eligible = [r.robot_id for r,m in zip(robots,mask) if m]
assert observation.shape == (98,) and mask.shape == (7,) and eligible == ["M01","M02"]
name = "reward_confirm_nav2_sweep12_w40_a35_q15_i10_seed7101_200k"
path = graph.shortest_path(task.source, task.destination)
def point(w):
    return [round(w.x, 4), round(-w.y, 4)]
route = [point(graph.waypoints_by_name[name]) for name in path]
lanes = [[point(graph.waypoints_by_index[i]), point(graph.waypoints_by_index[j])]
         for i, neighbors in graph.adjacency.items() for j, _ in neighbors if i < j]
checkpoint = project / "experiments/fleet_sizing/results_rl/models" / name / "final_model.zip"
digest = sha256(checkpoint.read_bytes()).hexdigest()
assert digest == "1972295e176e6907d3bee4d01b301fa10526dac40dca38a5e867fe1a63825d07"
policy = MaskablePPO.load(checkpoint, device="cpu")
assert policy.observation_space.contains(observation) and policy.action_space.n == len(mask)
picked, _ = policy.predict(observation, deterministic=True, action_masks=mask)
action = int(picked.item())
assert mask[action]
metadata = json.loads((project / "experiments/fleet_sizing/results_rl/metadata" / (name + ".json")).read_text())
result = {
    "taskCode": capture["taskCode"], "taskId": capture["id"], "taskType": task.task_type,
    "source": task.source, "destination": task.destination, "priority": capture["priority"],
    "scheduledAt": capture["scheduledAt"], "states": ["pending", "assigned"],
    "eligible": eligible, "robotId": ids[action], "action": action, "illustrative": True, "checkpointSha256": digest,
    "reward": metadata["reward_config"], "observation": observation.tolist(),
    "route": route, "lanes": lanes,
    "robots": [{"id":r.robot_id,"type":r.robot_type,"status":r.status,
                "battery":round(r.battery_soc*100),"eligible":bool(ok),
                "capabilityMatch":task.task_type in r.capabilities} for r,ok in zip(robots,mask)],
    "observationSize":int(observation.size), "actionMask":mask.tolist(),
}
(video/"src/ppo-v10-observation.json").write_text(json.dumps(result,indent=2)+"\n")
print(result)
