import * as THREE from 'three'
import { rmfToThree } from '@/config/rmfMapTransform.js'

const OPEN_ANGLE = 1.35
// A robot standing still opens the door only when it is in the door's swing,
// so a robot parked or waiting beside a door leaves it closed.
const DOORWAY_DISTANCE = 0.45
// A robot whose route goes through the door opens it from this far.
const APPROACH_DISTANCE = 2
// A robot without a known route (e.g. returning to charge) must be moving
// almost straight at the door, and closer, so passing traffic leaves it shut.
const UNROUTED_APPROACH_DISTANCE = 1.5
const MIN_MOVING_SPEED = 0.05
const MIN_HEADING_COSINE = 0.9
// Without door endpoints, a route counts as passing through the door when it
// comes this close to the door's centre.
const ROUTE_THROUGH_DOOR_DISTANCE = 0.5
// Route-following robots ask for the door when their next step comes this close.
const ROUTE_REQUEST_DISTANCE = 1.7
// Keep the door open briefly after the last robot needed it, so a robot that
// pauses between pose updates does not make the door swing shut and reopen.
const CLOSE_DELAY_SECONDS = 1.5
const SWING_SECONDS = 0.7
const MODEL_DOOR_ALIASES = { consult_1_door: 'consult_a_door', consult_2_door: 'ward_d_door', waste_return_door: 'storage_door', clothes_return_door: 'recycling_room' }

const smoothstep = (value) => value * value * (3 - 2 * value)

const cross = (ax, az, bx, bz) => ax * bz - az * bx
const segmentsIntersect = (p, q, a, b) => {
  const d1 = cross(q.x - p.x, q.z - p.z, a.x - p.x, a.z - p.z)
  const d2 = cross(q.x - p.x, q.z - p.z, b.x - p.x, b.z - p.z)
  const d3 = cross(b.x - a.x, b.z - a.z, p.x - a.x, p.z - a.z)
  const d4 = cross(b.x - a.x, b.z - a.z, q.x - a.x, q.z - a.z)
  return d1 * d2 <= 0 && d3 * d4 <= 0
}
const distanceToSegment = (point, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z
  const lengthSq = dx * dx + dz * dz
  const t = lengthSq ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSq)) : 0
  return Math.hypot(point.x - (a.x + t * dx), point.z - (a.z + t * dz))
}

// Whether a route polyline passes through the door's opening.
export function routePassesDoor(route, door) {
  for (let index = 0; index < route.length - 1; index += 1) {
    const from = route[index], to = route[index + 1]
    if (door.ends ? segmentsIntersect(from, to, door.ends[0], door.ends[1])
      : distanceToSegment(door.center, from, to) < ROUTE_THROUGH_DOOR_DISTANCE) return true
  }
  return false
}

// motion: { position, velocity, route } for one robot; route may be null.
export function robotNeedsDoor(motion, door) {
  if (!motion?.position) return false
  const center = door.center ?? door
  const toDoorX = center.x - motion.position.x
  const toDoorZ = center.z - motion.position.z
  const distance = Math.hypot(toDoorX, toDoorZ)
  if (distance < DOORWAY_DISTANCE) return true
  if (motion.route?.length > 1) {
    if (distance >= APPROACH_DISTANCE) return false
    // Cache per route array: routes only change when a task starts or advances.
    door.routeCache ??= new WeakMap()
    if (!door.routeCache.has(motion.route)) door.routeCache.set(motion.route, routePassesDoor(motion.route, door))
    return door.routeCache.get(motion.route)
  }
  if (distance >= UNROUTED_APPROACH_DISTANCE || !motion.velocity) return false
  const speed = Math.hypot(motion.velocity.x, motion.velocity.z)
  if (speed < MIN_MOVING_SPEED) return false
  const heading = (motion.velocity.x * toDoorX + motion.velocity.z * toDoorZ) / (speed * distance)
  return heading >= MIN_HEADING_COSINE
}

export class RmfDoorController {
  constructor({ model, doorNames, doors = [] }) {
    model.updateMatrixWorld(true)
    this.doors = doorNames.flatMap((name) => {
      const modelName = model.getObjectByName(`${name}__right_joint`) || model.getObjectByName(`${name}__left_joint`) ? name : (MODEL_DOOR_ALIASES[name] || name)
      const joints = ['left', 'right'].map((side) => ({ side, joint: model.getObjectByName(`${modelName}__${side}_joint`) })).filter(({ joint }) => joint)
      if (!joints.length) return []
      // Everything under a door joint swings with it. In the Blender model a door
      // is two solid layers, the leaf (__proxy) and a slightly larger backing
      // panel named *_frame, so both must move; neither is a fixed door frame.
      const endpoints = doors.find((door) => door.name === name)?.endpoints
      const mappedCenter = endpoints?.length === 2 ? rmfToThree({ x: (endpoints[0][0] + endpoints[1][0]) / 2, y: (endpoints[0][1] + endpoints[1][1]) / 2 }) : null
      const ends = endpoints?.length === 2 ? endpoints.map(([x, y]) => rmfToThree({ x, y })) : null
      return [{
        name,
        ends,
        center: mappedCenter ? new THREE.Vector3(mappedCenter.x, mappedCenter.y, mappedCenter.z) : joints.reduce((point, { joint }) => point.add(joint.getWorldPosition(new THREE.Vector3())), new THREE.Vector3()).divideScalar(joints.length),
        joints: joints.map(({ side, joint }) => ({ joint, closed: joint.rotation.y, direction: side === 'left' ? -1 : 1 })),
        openness: 0,
        open: false,
        idleSeconds: 0,
        requested: false,
      }]
    })
  }

  canMove(current, next) {
    return this.doors.every((door) => {
      const distance = Math.hypot(next.x - door.center.x, next.z - door.center.z)
      const previous = Math.hypot(current.x - door.center.x, current.z - door.center.z)
      if (distance < ROUTE_REQUEST_DISTANCE && distance <= previous) door.requested = true
      return door.openness >= 0.95 || distance >= 1.15 || distance > previous
    })
  }

  // robotMotions: [{ position, velocity }] for each robot on the floor.
  update(delta, robotMotions) {
    const step = Math.min(Math.max(delta, 0), 0.1)
    for (const door of this.doors) {
      const needed = door.requested || robotMotions.some((motion) => robotNeedsDoor(motion, door))
      door.requested = false
      if (needed) {
        door.open = true
        door.idleSeconds = 0
      } else if (door.open) {
        door.idleSeconds += step
        if (door.idleSeconds >= CLOSE_DELAY_SECONDS) door.open = false
      }
      // Swing at a constant rate so the door always finishes fully open or fully closed.
      const target = door.open ? 1 : 0
      const swing = step / SWING_SECONDS
      door.openness = door.openness < target ? Math.min(target, door.openness + swing) : Math.max(target, door.openness - swing)
      const angle = OPEN_ANGLE * smoothstep(door.openness)
      for (const { joint, closed, direction } of door.joints) joint.rotation.y = closed + direction * angle
    }
  }

  dispose() {
    for (const door of this.doors) for (const { joint, closed } of door.joints) joint.rotation.y = closed
    this.doors = []
  }
}
