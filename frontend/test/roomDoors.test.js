import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import navigation from '../public/generated/rmf-navigation.json'
import { buildRoomLabels, RoomLabelLayer } from '@/three/navigation/RoomLabelLayer.js'
import { RobotRouteController } from '@/three/navigation/RobotRouteController.js'
import { RmfDoorController, routePassesDoor } from '@/three/navigation/RmfDoorController.js'
import { rmfToThree } from '@/config/rmfMapTransform.js'
import { buildLiveMapRoutes } from '@/data/liveMapSnapshot.js'

it('builds one label per mapped room and includes rooms known only by their doors', () => {
  const labels = buildRoomLabels(navigation)
  const names = labels.map((entry) => entry.label)
  expect(new Set(names).size).toBe(names.length)
  expect(names).toContain('Ward A')
  expect(names).toContain('Pantry')
  expect(names.filter((name) => name.includes('Restroom'))).toEqual(["Men's Restroom", "Women's Restroom"])
  expect(names).toContain('Consultation Room 3')
  expect(names).toContain('Waste Return')
  expect(names).not.toContain('Ward C')
  expect(labels.find((entry) => entry.label === 'Ward A').x).toBeCloseTo((6.511714402289311 + 6.467082821004599) / 2)
})

const still = (x, z) => ({ position: new THREE.Vector3(x, 0, z), velocity: new THREE.Vector3() })
const moving = (x, z, vx, vz) => ({ position: new THREE.Vector3(x, 0, z), velocity: new THREE.Vector3(vx, 0, vz) })
const testDoor = () => {
  const root = new THREE.Group()
  const joint = new THREE.Group(); joint.name = 'test__right_joint'
  root.add(joint)
  return { joint, controller: new RmfDoorController({ model: root, doorNames: ['test'] }) }
}
const run = (controller, seconds, motions) => { for (let t = 0; t < seconds; t += .1) controller.update(.1, motions) }

describe('door approach animation', () => {
  it('swings both layers of the door, the leaf and the backing panel, together', () => {
    const root = new THREE.Group()
    const joint = new THREE.Group(); joint.name = 'ward_a_door__right_joint'; joint.position.set(2, 0, 3)
    const panel = new THREE.Group(); panel.name = 'ward_a_door_frame'; panel.position.x = .5
    const leaf = new THREE.Group(); leaf.name = 'ward_a_door__right__proxy'; leaf.position.x = -.5
    joint.add(panel, leaf); root.add(joint)
    const panelBefore = panel.getWorldPosition(new THREE.Vector3())
    const controller = new RmfDoorController({ model: root, doorNames: ['ward_a_door'] })
    expect(panel.parent).toBe(joint)
    run(controller, 1, [still(2, 3)])
    expect(joint.rotation.y).toBeGreaterThan(0)
    root.updateMatrixWorld(true)
    expect(panel.getWorldPosition(new THREE.Vector3()).distanceTo(panelBefore)).toBeGreaterThan(.1)
    controller.dispose()
    expect(joint.rotation.y).toBe(0)
  })

  it('always finishes fully open, then fully closed after the robot has gone', () => {
    const { joint, controller } = testDoor()
    run(controller, 1, [still(0, 0)])
    const fullyOpen = joint.rotation.y
    expect(fullyOpen).toBeCloseTo(1.35)
    run(controller, 1, [still(20, 20)])
    expect(joint.rotation.y).toBe(fullyOpen)
    run(controller, 2, [still(20, 20)])
    expect(joint.rotation.y).toBe(0)
  })

  it('opens for a robot without a route only when it drives straight at the door', () => {
    const { joint, controller } = testDoor()
    run(controller, 1, [moving(-1.6, 0, .5, 0)])
    expect(joint.rotation.y).toBe(0)
    run(controller, 1, [moving(-1.2, 0, .5, 0)])
    expect(joint.rotation.y).toBeCloseTo(1.35)
  })

  it('opens for a robot whose route goes through the door, not one whose route passes it', () => {
    // A door across the corridor at x = 0; points are in RMF map coordinates.
    const at = (x, y) => { const p = rmfToThree({ x, y }); return new THREE.Vector3(p.x, 0, p.z) }
    const model = new THREE.Group()
    const joint = new THREE.Group(); joint.name = 'test__right_joint'; model.add(joint)
    const controller = new RmfDoorController({ model, doorNames: ['test'], doors: [{ name: 'test', endpoints: [[0, -.5], [0, .5]]}] })
    const through = [at(-3, 0), at(3, 0)]
    const alongside = [at(-3, 1.2), at(3, 1.2)]
    const robot = route => ({ position: at(-1.5, route === through ? 0 : 1.2), velocity: new THREE.Vector3(), route })
    run(controller, 1, [robot(alongside)])
    expect(joint.rotation.y).toBe(0)
    run(controller, 1, [robot(through)])
    expect(joint.rotation.y).toBeCloseTo(1.35)
  })

  it('stays closed for robots parked nearby or passing alongside', () => {
    const { joint, controller } = testDoor()
    run(controller, 2, [still(-1.5, 0), moving(0, 1.2, .5, 0), moving(1.5, 0, .5, 0)])
    expect(joint.rotation.y).toBe(0)
  })
})

it('holds robot progress until the door is open, then resumes', () => {
  const model = new THREE.Group()
  const joint = new THREE.Group()
  joint.name = 'test__right_joint'
  model.add(joint)
  const doors = new RmfDoorController({ model, doorNames: ['test'] })
  const robot = new RobotRouteController({ id: 'R01', parent: new THREE.Group(), points: [new THREE.Vector3(-2, 0, 0), new THREE.Vector3(2, 0, 0)], color: 0xffffff })
  robot.update(10, null, 0, doors)
  expect(robot.waitingForDoor).toBe(true)
  expect(robot.getWorldPosition().x).toBeLessThanOrEqual(-1.15)
  const stopped = robot.distance
  robot.update(.1, null, 0, doors)
  expect(robot.distance).toBe(stopped)
  for (let i = 0; i < 10; i++) doors.update(.1, [robot.getMotion()])
  robot.update(1, null, 0, doors)
  expect(robot.waitingForDoor).toBe(false)
  expect(robot.distance).toBeGreaterThan(stopped)
  robot.dispose()
  doors.dispose()
})


it('anchors restroom labels to their entrance doors on the same corridor', () => {
  const labels = buildRoomLabels(navigation)
  const men = labels.find((entry) => entry.id === 'restroom_men')
  const women = labels.find((entry) => entry.id === 'restroom_women')
  expect(men.x).toBeCloseTo(23.416814)
  expect(women.x).toBeCloseTo(27.164965)
  expect(Math.abs(men.y - women.y)).toBeLessThan(.03)
})

it('keeps crowded room labels within one row of their door instead of cascading down the map', () => {
  const container = document.createElement('div')
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 100)
  camera.position.z = 10
  camera.updateMatrixWorld()
  const canvas = { getBoundingClientRect: () => ({ width: 800, height: 800 }) }
  const layer = new RoomLabelLayer({ data: navigation, container, camera, canvas })
  for (const entry of layer.entries) {
    entry.point.set(0, 0, 0)
    Object.defineProperty(entry.root, 'offsetWidth', { value: 150 })
    Object.defineProperty(entry.root, 'offsetHeight', { value: 36 })
  }
  layer.update()
  for (const entry of layer.entries) {
    const y = Number(entry.root.style.transform.match(/translate3d\([^,]+, ([^p]+)px/)[1])
    expect(Math.abs(y - 400)).toBeLessThanOrEqual(42)
  }
  layer.dispose()
})

it('walks a live robot to each new pose over one update interval instead of jumping', () => {
  const robot = new RobotRouteController({ id: 'R01', parent: new THREE.Group(), color: 0xffffff })
  robot.setRoute([new THREE.Vector3(0, 0, 0)], 0)
  robot.setLivePose(new THREE.Vector3(0, 0, 0), 0)
  robot.setLivePose(new THREE.Vector3(1, 0, 0), 0)
  expect(robot.getWorldPosition().x).toBeCloseTo(0)
  robot.update(.5, null, 0, null)
  expect(robot.getWorldPosition().x).toBeCloseTo(.5)
  expect(robot.getMotion().velocity.x).toBeCloseTo(1)
  robot.update(1, null, 0, null)
  expect(robot.getWorldPosition().x).toBeCloseTo(1)
  robot.setLivePose(new THREE.Vector3(30, 0, 0), 0)
  expect(robot.getWorldPosition().x).toBeCloseTo(30)
  robot.dispose()
})

it('on the hospital graph, a route into the laboratory goes through only the laboratory door', () => {
  const task = { id: 'T1', robotId: 'r1', source: 'pharmacy', backendDestination: 'lab', status: 'executing', priority: 'normal' }
  const route = buildLiveMapRoutes(navigation, [task])[0]
  const vertices = new Map(navigation.vertices.map((vertex) => [vertex.id, vertex]))
  const points = route.vertexIds.map((id) => { const p = rmfToThree(vertices.get(id)); return new THREE.Vector3(p.x, 0, p.z) })
  const crossed = navigation.doors.filter((door) => routePassesDoor(points, {
    ends: door.endpoints.map(([x, y]) => rmfToThree({ x, y })),
  })).map((door) => door.name)
  expect(crossed).toContain('lab_door')
  expect(crossed).not.toContain('ward_a_door')
  expect(crossed).not.toContain('Pantry_room')
})
