import { toScheduleTask } from '@/services/taskApi.js'
import { normalizeFloor } from '@/data/overviewStatusData.js'
import { dispatchWaypointLabels } from '@/config/dispatchDestinations.js'
import { robotDisplayCode } from '@/config/robotDisplayCode.js'
import { shortestVertexPath, robotRouteColors, sortTasksByPriority } from '@/data/demoActiveRoutes.js'

// A robot that has not reported for this long, or whose ROS link is down, is offline.
export const TELEMETRY_STALE_AFTER_MS = 15_000
const telemetryStale = (robot, connection, now) => {
  if (connection?.status && connection.status !== 'connected') return true
  const lastUpdate = Date.parse(robot.lastUpdate)
  return Number.isFinite(lastUpdate) && now - lastUpdate > TELEMETRY_STALE_AFTER_MS
}
const states = { '待命':'idle','待命中':'idle','在線':'idle','忙碌':'busy','已指派待執行':'assigned','執行任務中':'busy','充電中':'charging','緊急停止':'error','暫停':'paused','離線':'offline' }
export function adaptLiveMapSnapshot(snapshot, records, now = Date.now()) {
  const robots = snapshot.robots.map(robot => {
    const stale = robot.hasTelemetry === true && telemetryStale(robot, snapshot.connection, now)
    return { ...robot, displayCode:robotDisplayCode(robot.id),
    floorId:normalizeFloor(robot.levelName), state:stale ? 'offline' : states[robot.status] || 'unknown',
    battery:robot.hasTelemetry && !stale ? robot.battery : null,
    // An offline robot keeps its last known pose so the map can show where it was.
    hasPose:robot.hasTelemetry === true && !!normalizeFloor(robot.levelName) && [robot.x,robot.y,robot.yaw].every(Number.isFinite),
  }})
  const tasks = records.map(record => ({ ...toScheduleTask(record), source:record.source, destination:record.destination,
    backendStatus:record.status, backendDestination:record.destination,
    status:record.status === 'running' ? 'executing' : record.status,
  }))
  return {robots,tasks,connection:snapshot.connection}
}

const robotDrawerRank = { busy: 0, assigned: 1 }

export function orderLiveMapRobots(robots) {
  return [...robots].sort((a, b) => (robotDrawerRank[a.state] ?? 2) - (robotDrawerRank[b.state] ?? 2))
}

// A robot this close to its task source has picked up and is heading on.
export const SOURCE_REACHED_DISTANCE = 1.5
// A Nav2 path is joined to the graph only if it ends this close to a graph vertex.
export const PLAN_JOIN_DISTANCE = 1

// Running tasks first, then by priority and scheduled time.
export const sortActiveTasks = tasks => {
  const byPriority = sortTasksByPriority(tasks)
  return byPriority.sort((a, b) => (a.status === 'executing' ? 0 : 1) - (b.status === 'executing' ? 0 : 1))
}

// The task each robot is carrying out now, most urgent first. Tasks that are
// only assigned and waiting their turn, and tasks of robots that have gone
// offline, have no route to draw. Development simulations run without telemetry.
export function currentRobotTasks(tasks, robots = []) {
  const offline = new Set(robots.filter(robot => robot.state === 'offline').map(robot => robot.id))
  const byRobot = new Map()
  for (const task of sortActiveTasks(tasks.filter(task => task.robotId && task.status === 'executing' && (task.isSimulated || !offline.has(task.robotId))))) {
    if (!byRobot.has(task.robotId)) byRobot.set(task.robotId, task)
  }
  return [...byRobot.values()]
}

const connectedVertices = data => {
  const connected = new Set(data.lanes.flatMap(lane => [lane.from, lane.to]))
  return data.vertices.filter(vertex => connected.has(vertex.id) && Number.isFinite(vertex.x) && Number.isFinite(vertex.y))
}
export function nearestVertex(data, point) {
  let best = null, bestDistance = Infinity
  for (const vertex of connectedVertices(data)) {
    const distance = Math.hypot(vertex.x - point.x, vertex.y - point.y)
    if (distance < bestDistance) { best = vertex; bestDistance = distance }
  }
  return best
}

// Remember running tasks whose robot has reached the source, so the route
// stops drawing the leg to the source once the pickup is done.
export function trackSourceArrivals(reachedSources, data, tasks, robots) {
  const waypointByName = new Map(data.namedWaypoints.map(point => [point.name, point]))
  for (const task of tasks) {
    if (task.status !== 'executing' || reachedSources.has(task.id)) continue
    const robot = robots.find(entry => entry.id === task.robotId)
    const source = waypointByName.get(task.source)
    if (robot?.hasPose && source && Math.hypot(robot.x - source.x, robot.y - source.y) <= SOURCE_REACHED_DISTANCE) reachedSources.add(task.id)
  }
  return reachedSources
}

// Traffic Editor supplies the graph; this is a reference route, not an execution trace.
// Real robots get robot position -> source -> destination until they reach the source.
// routeStarts (task id -> vertex id) pins where that first leg starts, so the route
// does not change, and get redrawn, every time the robot passes another vertex.
export function buildLiveMapRoutes(data,tasks,robots=[],reachedSources=new Set(),routeStarts=new Map()) {
  const waypointByName = new Map(data.namedWaypoints.map(point => [point.name,point]))
  const vertexById = new Map(data.vertices.map(vertex => [vertex.id,vertex]))
  return currentRobotTasks(tasks,robots).map(task=>{
    const source=waypointByName.get(task.source),destination=waypointByName.get(task.destinationId || task.backendDestination)
    const toDestination=source && destination ? shortestVertexPath(data,source.id,destination.id) : []
    const robot=robots.find(entry => entry.id === task.robotId)
    let start=null
    if (!task.isSimulated && source && !reachedSources.has(task.id)) {
      start=vertexById.get(routeStarts.get(task.id)) || (robot?.hasPose ? nearestVertex(data,robot) : null)
      if (start) routeStarts.set(task.id,start.id)
    }
    const toSource=start && start.id !== source.id ? shortestVertexPath(data,start.id,source.id) : []
    const vertexIds=toSource.length>1 && toDestination.length>1 ? [...toSource,...toDestination.slice(1)] : toDestination
    // The robot's actual Nav2 path. RMF hands Nav2 one leg at a time, so it only
    // reaches the next waypoint; the rest of the task continues along the graph
    // from where that path ends (to the source if not yet reached, then on to
    // the destination), so the drawing never jumps straight through walls.
    const plan=!task.isSimulated && Array.isArray(robot?.plannedPath) && robot.plannedPath.length>1
      ? robot.plannedPath.filter(point=>Number.isFinite(point?.[0]) && Number.isFinite(point?.[1])).map(([x,y])=>({x,y})) : null
    let livePoints=null
    if (plan?.length>1 && destination) {
      // A path ending off the graph (e.g. at a parking spot) is drawn on its own.
      const closest=nearestVertex(data,plan.at(-1))
      const planEnd=closest && Math.hypot(closest.x-plan.at(-1).x,closest.y-plan.at(-1).y)<=PLAN_JOIN_DISTANCE ? closest : null
      const sourceReached=reachedSources.has(task.id)
      const legs=!planEnd ? []
        : sourceReached || !source ? shortestVertexPath(data,planEnd.id,destination.id)
        : [...shortestVertexPath(data,planEnd.id,source.id),...toDestination.slice(1)]
      const onwards=legs.length>1 || planEnd?.id===(sourceReached ? destination.id : source?.id)
        ? legs.map(id=>vertexById.get(id)).filter(Boolean).map(({x,y})=>({x,y})) : []
      livePoints=[...plan,...onwards]
    }
    return {...task,taskId:task.id,vertexIds,livePoints,approachVertexCount:toSource.length>1 ? toSource.length-1 : 0,
      sourceReached:reachedSources.has(task.id),
      progress:0,colors:robotRouteColors[task.robotId] || robotRouteColors.R04}
  }).filter(route=>route.vertexIds.length>1)
}
export function buildLiveMapLocationDetails(data,tasks,robots) {
  const endpoints = new Set(tasks.flatMap(task=>[task.source,task.backendDestination]))
  const details=Object.fromEntries(data.namedWaypoints.filter(point=>dispatchWaypointLabels[point.name] || endpoints.has(point.name)).map(point=>[point.name,{label:dispatchWaypointLabels[point.name] || point.name, ...(point.name.startsWith('charging_station_') ? {statusKey:'charging'} : {})}]))
  for(const task of currentRobotTasks(tasks,robots)) for(const name of [task.source,task.backendDestination]) {
    const detail=details[name]
    if(!detail || detail.taskId) continue
    Object.assign(detail,{taskId:task.id,taskCode:task.taskCode || task.id,robotId:task.robotId,
      robot:robotDisplayCode(task.robotId),priority:task.priority,
      statusKey:'active',color:(robotRouteColors[task.robotId] || robotRouteColors.R04).main,
      isDestination:name===task.backendDestination})
  }
  return details
}

// Session-local preview placement; never writes simulated telemetry to the backend.
export function withPreviewPositions(robots,data,placements,random=Math.random) {
  const connected=new Set(data.lanes.flatMap(lane=>[lane.from,lane.to]))
  const vertices=data.vertices.filter(vertex=>connected.has(vertex.id) && Number.isFinite(vertex.x) && Number.isFinite(vertex.y))
  const junctions=vertices.filter(vertex=>/junction/.test(vertex.name || ''))
  const candidates=junctions.length>=robots.length ? junctions : vertices
  const occupied=robots.filter(robot=>robot.hasPose).map(robot=>({x:robot.x,y:robot.y}))
  return robots.map(robot=>{
    if(robot.hasPose || robot.floorId!=='floor1') return robot
    let position=placements.get(robot.id)
    if(!position){
      const used=[...placements.values(),...occupied]
      const available=candidates.filter(vertex=>used.every(p=>Math.hypot(vertex.x-p.x,vertex.y-p.y)>=1.5))
      const point=available[Math.min(available.length-1,Math.floor(random()*available.length))]
      if(!point)return robot
      position={x:point.x,y:point.y,yaw:0}
      placements.set(robot.id,position)
    }
    return {...robot,...position,hasPose:true,positionSource:'preview'}
  })
}

// For a development simulation, place the display model at its route source.
// Real telemetry always wins; this does not write a pose back to the API.
export function placeSimulatedRobotsAtRouteStart(robots,routes,data) {
  const vertices = new Map(data.vertices.map(vertex => [vertex.id,vertex]))
  return robots.map(robot => {
    if (robot.positionSource !== 'preview') return robot
    const route = routes.find(entry => entry.robotId === robot.id && entry.isSimulated)
    const first = vertices.get(route?.vertexIds?.[0])
    const second = vertices.get(route?.vertexIds?.[1])
    if (!first || !second) return robot
    return {...robot,x:first.x,y:first.y,yaw:Math.atan2(second.y-first.y,second.x-first.x)}
  })
}
