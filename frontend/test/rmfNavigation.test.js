import { describe, expect, it, vi } from 'vitest'
import { demoFleetStore } from '../src/stores/demoFleetStore.js'
import navigation from '../public/generated/rmf-navigation.json'
import * as THREE from 'three'
import { rmfMapTransform, rmfToThree } from '../src/config/rmfMapTransform.js'
import { buildActiveRoutes, buildLocationDetails, robotRouteColors, routeLayerY, routeVisualConfig, sortTasksByPriority } from '../src/data/demoActiveRoutes.js'
import { LocationMarkerLayer } from '../src/three/navigation/LocationMarkerLayer.js'
import { RobotRouteController, REALTIME_ROBOT_SCALE_MULTIPLIER, ROBOT_HIT_TARGET } from '../src/three/navigation/RobotRouteController.js'
import { RmfNavigationLayer } from '../src/three/navigation/RmfNavigationLayer.js'
import { robotVisualThemes, semanticColors } from '../src/config/robotVisualThemes.js'

describe('RMF navigation data', () => {
  it('sorts task copies by priority, start time, then id and defaults missing priority to normal', () => {
    const source = [
      { id: 'T004', priority: 'low', startTime: '08:00:00' },
      { id: 'T003', priority: 'high', startTime: '09:30:00' },
      { id: 'T002', startTime: '08:30:00' },
      { id: 'T001', priority: 'high', startTime: '09:30:00' },
      { id: 'T005', priority: 'normal', startTime: '10:00:00' },
    ]
    expect(sortTasksByPriority(source).map((task) => task.id)).toEqual(['T001', 'T003', 'T002', 'T005', 'T004'])
    expect(source.map((task) => task.id)).toEqual(['T004', 'T003', 'T002', 'T001', 'T005'])
  })

  it('contains the authoritative L1 graph and named charging waypoint', () => {
    expect(navigation.sourceBuilding).toBe('ros2_ws/src/my_hospital_rmf/maps/L1.building.yaml')
    expect(navigation.sourceNavigationGraph).toBe('ros2_ws/src/my_hospital_rmf/nav_graphs_generated/0.yaml')
    expect(navigation.levels.map((level) => level.id)).toEqual(['L1'])
    expect(navigation.vertices).toHaveLength(51)
    expect(navigation.lanes).toHaveLength(104)
    expect(navigation.namedWaypoints).toHaveLength(51)
    expect(navigation.chargingWaypoints.map((vertex) => vertex.name)).toEqual(['charging_station_2'])
    expect(navigation.doors).toHaveLength(25)
  })

  it('uses a fixed inverted-Y transform aligned with the centered GLB', () => {
    const reception = navigation.vertices.find((vertex) => vertex.name === 'reception_back')
    const world = rmfToThree(reception)
    expect(rmfMapTransform.invertY).toBe(true)
    expect(world.x).toBeCloseTo(0.274057, 5)
    expect(world.z).toBeCloseTo(4.724083, 5)
  })

  it('builds active routes dynamically and keeps every hop on an actual RMF lane', () => {
    const lanes = new Set(navigation.lanes.map((lane) => `${lane.from}:${lane.to}`))
    const ids = buildActiveRoutes(navigation, [{
      id: 'T001', robotId: 'R01', title: '藥品配送', source: 'Pharmacy',
      destination: 'Nurse Reception', priority: 'high', startTime: '09:30:00', status: 'executing',
    }])[0].vertexIds
    ids.slice(1).forEach((id, index) => expect(lanes.has(`${ids[index]}:${id}`)).toBe(true))
  })

  it('uses the actual Graph 0 path and yellow visual treatment for Robot 02', () => {
    const route = buildActiveRoutes(navigation, [{
      id: 'T002', robotId: 'R02', title: '檢體運送', source: 'Consultation Room 2',
      destination: 'Laboratory', priority: 'normal', startTime: '11:00:00', status: 'executing',
    }])[0]
    expect(route.vertexIds.map((id) => navigation.vertices.find((vertex) => vertex.id === id).name)).toEqual(['consult_2_2', 'consult_2_1', 'consult_2_junction', 'nurse_station_junction', 'consult_3_junction', 'ward_b_junction', 'left_top_junction', 'lab_junction', 'lab'])
    expect(route.colors.main).toBe(0xfbe251)
    expect(robotVisualThemes.R02.main).toBe('#FBE251')
    expect(robotVisualThemes.R03.main).toBe('#8AAE48')
    // Grey marks offline robots, so no robot may use it as its own colour.
    expect(Object.values(robotVisualThemes).map((theme) => theme.main)).not.toContain('#77746D')
    expect(robotVisualThemes.R01.main).toBe('#FB9966')
    expect(semanticColors.success).toBe('#77746D')
    expect(semanticColors.destination).toBe('#FB9966')
  })

  it('draws the entire active route in saturated color and overlays completed segments', () => {
    const route = buildActiveRoutes(navigation, [{
      id: 'T001', robotId: 'R01', title: '藥品配送', source: 'Pharmacy',
      destination: 'Nurse Reception', priority: 'high', startTime: '09:30:00', status: 'executing',
    }])[0]
    const parent = new THREE.Group()
    const layer = new RmfNavigationLayer({
      data: navigation,
      parent,
      routes: [route],
      camera: new THREE.PerspectiveCamera(),
      showRobotModels: false,
    })
    const entry = layer.routeEntries[0]
    expect(entry.activeRouteGroup.children).toHaveLength((route.vertexIds.length - 1) * 2 + 1)
    expect(entry.activeRouteGroup.children.every((mesh) => mesh.material.color.getHex() === 0xfb9966)).toBe(true)
    expect(entry.activeRouteGroup.children.every((mesh) => mesh.material.opacity === 0.82 && mesh.material.blending === THREE.NormalBlending && mesh.renderOrder === 2)).toBe(true)
    expect(entry.completedRouteGroup.children.length).toBeGreaterThan(0)
    expect(entry.completedRouteGroup.children.every((mesh) => mesh.material.color.getHex() === 0xfb9966 && mesh.renderOrder === 3)).toBe(true)
    const firstArrowPosition = entry.arrows[0].position.clone()
    layer.update(0.5)
    expect(entry.arrows[0].position.distanceTo(firstArrowPosition)).toBeGreaterThan(0.01)
    layer.dispose()
  })

  it('controls navigation, active routes, arrows, and robots independently', () => {
    const route = buildActiveRoutes(navigation, [{
      id: 'T001', robotId: 'R01', title: '藥品配送', source: 'Pharmacy',
      destination: 'Nurse Reception', priority: 'high', startTime: '09:30:00', status: 'executing',
    }])[0]
    const layer = new RmfNavigationLayer({
      data: navigation,
      parent: new THREE.Group(),
      routes: [route],
      camera: new THREE.PerspectiveCamera(),
      showRobotModels: false,
    })

    layer.setBaseVisible(false)
    expect(layer.baseGroup.visible).toBe(false)
    expect(layer.activeGroup.visible).toBe(true)

    layer.setActiveVisible(false)
    expect(layer.activeGroup.visible).toBe(false)
    expect(layer.completedGroup.visible).toBe(false)
    expect(layer.baseGroup.visible).toBe(false)

    layer.setArrowsVisible(false)
    expect(layer.routeEntries[0].arrows.every((arrow) => !arrow.visible)).toBe(true)
    expect(layer.activeGroup.visible).toBe(false)

    layer.setRobotsVisible(false)
    expect(layer.robotGroup.visible).toBe(false)
    expect(layer.baseGroup.visible).toBe(false)

    layer.dispose()
  })

  it('keeps base, active, selected, and hit-target dimensions explicit', () => {
    expect(routeVisualConfig).toMatchObject({
      baseRouteRadius: 0.04,
      width: 0.32,
      activeRouteRadius: 0.16,
      selectedRouteRadius: 0.192,
      opacity: 0.82,
      arrowLength: 0.42,
      arrowWidth: 0.34,
      arrowSpacing: 1.15,
      arrowFlowSpeed: 0.9,
      baseHeight: 0.025,
      routeHeight: 0.055,
      completedHeight: 0.065,
      arrowHeight: 0.085,
    })
    expect(robotRouteColors.R01).toMatchObject({ main: 0xfb9966, completed: 0xfb9966 })
    expect(routeLayerY).toMatchObject({ R01: 0.031, R02: 0.034, R03: 0.037 })
    expect(REALTIME_ROBOT_SCALE_MULTIPLIER).toBe(1.4)
    expect(ROBOT_HIT_TARGET).toMatchObject({ radius: 0.45, height: 0.8 })
  })

  it('uses idle, approaching, and arrived destination states without changing to success green', () => {
    const container = document.createElement('div')
    const canvas = document.createElement('canvas')
    canvas.getBoundingClientRect = () => ({ width: 800, height: 600, left: 0, top: 0 })
    const parent = new THREE.Group()
    const camera = new THREE.PerspectiveCamera()
    const environmentGroup = new THREE.Group()
    const waypoint = navigation.namedWaypoints.find((entry) => entry.name === 'lab')
    const layer = new LocationMarkerLayer({
      data: { namedWaypoints: [waypoint] },
      details: { lab: { label: 'Laboratory', taskId: 'T002', robotId: 'R02', robot: 'Robot 02', isDestination: true, color: 0xfbe251, theme: robotVisualThemes.R02 } },
      parent, container, camera, canvas, environmentGroup,
    })
    const entry = layer.entries[0]
    expect(entry.root.querySelector('.rmf-location__status')).toBeNull()
    expect(entry.root.style.getPropertyValue('--robot-color')).toBe('#FBE251')
    const farPosition = entry.nodeWorld.clone().add(new THREE.Vector3(2, 0, 0))
    layer.setDestinationState([{ id: 'T002', status: 'executing' }], new Map([['R02', farPosition]]), new Map([['R02', { progress: 0.2, isFinalSegment: false }]]))
    expect(entry.destinationState).toBe('idle')
    expect(entry.cube.material.opacity).toBe(0.14)
    layer.setDestinationState([{ id: 'T002', status: 'executing' }], new Map([['R02', farPosition]]), new Map([['R02', { progress: 0.8, isFinalSegment: false }]]))
    expect(entry.destinationState).toBe('approaching')
    expect(entry.cube.material.opacity).toBe(0.42)
    expect(entry.pin).toBeTruthy()
    layer.setDestinationState([{ id: 'T002', status: 'arrived' }], new Map([['R02', farPosition]]))
    expect(entry.destinationState).toBe('idle')
    const arrivedPosition = entry.nodeWorld.clone().add(new THREE.Vector3(0.1, 0, 0))
    layer.setDestinationState([{ id: 'T002', status: 'arrived' }], new Map([['R02', arrivedPosition]]))
    expect(entry.destinationState).toBe('arrived')
    expect(entry.cube.material.color.getHex()).toBe(0xfbe251)
    expect(entry.cube.material.opacity).toBe(0.96)
    expect(entry.cube.material.emissiveIntensity).toBe(0.9)
    expect(entry.marker.scale.x).toBeCloseTo(0.74 / 0.66)
    expect(entry.pin.userData.materials[0].color.getHex()).toBe(0xfbe251)
    expect(entry.pin.userData.materials[0].depthTest).toBe(false)
    expect(entry.pin.userData.baseScale).toBe(1.32)
    expect(entry.pin.position.y).toBeCloseTo(rmfToThree(waypoint).y + 0.55)
    layer.dispose()
  })

  it('uses charging red for the fixed charging station without changing Robot 03 routes', () => {
    const container = document.createElement('div')
    const canvas = document.createElement('canvas')
    const parent = new THREE.Group()
    const waypoint = navigation.namedWaypoints.find((entry) => entry.name === 'charging_station_1')
    const layer = new LocationMarkerLayer({
      data: { namedWaypoints: [waypoint] },
      details: { charging_station_1: { label: 'Charging Station A', statusKey: 'charging' } },
      parent,
      container,
      canvas,
      camera: new THREE.PerspectiveCamera(),
      environmentGroup: new THREE.Group(),
    })
    const entry = layer.entries[0]
    expect(entry.cube.material.color.getHex()).toBe(0xab3b3a)
    expect(entry.outline.material.color.getHex()).toBe(0xab3b3a)
    expect(entry.root.classList.contains('is-charging-station')).toBe(true)
    expect(entry.root.style.getPropertyValue('--location-color')).toBe('#ab3b3a')

    const chargingRoute = buildActiveRoutes(navigation, [{
      id: 'T006', robotId: 'R03', title: '前往充電', source: 'Ward A', destination: 'Charging Station A',
      priority: 'normal', startTime: '16:00:00', status: 'executing', direction: 'outbound',
    }])[0]
    expect(chargingRoute.colors.main).toBe(0x8aae48)
    layer.dispose()
  })

  it('reverses Graph 0 vertices and the active destination for a return leg', () => {
    const task = {
      id: 'T001', robotId: 'R01', title: '藥品配送', source: 'Pharmacy',
      destination: 'Nurse Reception', direction: 'return', priority: 'high', status: 'executing',
    }
    const route = buildActiveRoutes(navigation, [task])[0]
    expect(route.vertexIds[0]).toBe(navigation.namedWaypoints.find((entry) => entry.name === 'reception_back').id)
    expect(route.vertexIds.at(-1)).toBe(navigation.namedWaypoints.find((entry) => entry.name === 'pharmacy').id)
    const details = buildLocationDetails([task])
    expect(details.pharmacy.isDestination).toBe(true)
    expect(details.reception_back.isDestination).toBe(false)
  })
})


it('keeps a charging destination red when Robot 02 is assigned to it', () => {
 const waypoint = navigation.namedWaypoints.find(entry => entry.name === 'charging_station_1')
 const layer = new LocationMarkerLayer({
  data: { namedWaypoints: [waypoint] },
  details: { charging_station_1: { label: 'Charging Station A', statusKey: 'active', taskId: 'T006', robotId: 'R02', color: 0xfbe251, theme: robotVisualThemes.R02, isDestination: true } },
  parent: new THREE.Group(), container: document.createElement('div'), canvas: document.createElement('canvas'),
  camera: new THREE.PerspectiveCamera(), environmentGroup: new THREE.Group(),
 })
 const entry = layer.entries[0]
 expect(entry.root.classList.contains('is-charging-station')).toBe(true)
 expect(entry.cube.material.color.getHex()).toBe(0xab3b3a)
 expect(entry.pin.userData.materials[0].color.getHex()).toBe(0xab3b3a)
 expect(entry.root.style.getPropertyValue('--robot-color')).toBe('#FBE251')
 layer.dispose()
})


it('routes Robot 02 from Ward B to Clothes Return', () => {
  const route = buildActiveRoutes(navigation, demoFleetStore.tasks.value).find((entry) => entry.robotId === 'R02')
  expect(route.source).toBe('Ward B')
  expect(route.destination).toBe('Clothes Return')
  const byId = new Map(navigation.vertices.map((vertex) => [vertex.id, vertex]))
  expect(byId.get(route.vertexIds[0]).name).toBe('ward_b_2')
  expect(byId.get(route.vertexIds.at(-1)).name).toBe('clothes_return_2')
  const lanes = route.vertexIds.slice(1).map((to, index) => navigation.lanes.find((lane) => lane.from === route.vertexIds[index] && lane.to === to))
  expect(lanes.every(Boolean)).toBe(true)
  expect(lanes.every(Boolean)).toBe(true)
  expect(buildLocationDetails(demoFleetStore.tasks.value).clothes_return_2).toMatchObject({ taskId: 'T002', robotId: 'R02', isDestination: true })
})

it('places seven models from backend poses and does not simulate movement along reference routes',()=>{
 const load=vi.spyOn(RobotRouteController.prototype,'load').mockResolvedValue()
 const layer=new RmfNavigationLayer({data:navigation,parent:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),routes:[],showRobotModels:false})
 try {
  const robots=Array.from({length:7},(_,i)=>({id:`backend-${i}`,hasPose:true,x:i,y:2,yaw:0,state:'idle'}))
  layer.setLiveRobots(robots)
  expect(layer.robotControllers.size).toBe(7)
  const first=layer.robotControllers.get('backend-0')
  const position=first.wrapper.position.clone()
  layer.update(10)
  expect(first.wrapper.position.equals(position)).toBe(true)
  layer.setLiveRobots(robots.map(robot=>({...robot,x:robot.x+1})))
  expect(layer.robotControllers.get('backend-0')).toBe(first)
  expect(load).toHaveBeenCalledTimes(7)
  layer.setLiveRobots([{...robots[0],hasPose:false}])
  expect(layer.robotControllers.size).toBe(0)
 } finally { layer.dispose();load.mockRestore() }
})

it('animates only simulated preview robots and keeps progress through polling',()=>{
 const load=vi.spyOn(RobotRouteController.prototype,'load').mockResolvedValue()
 const layer=new RmfNavigationLayer({data:navigation,parent:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),routes:[],showRobotModels:false})
 try {
  const waypoints=['ward_a_1','ward_b_2'].map(name=>navigation.namedWaypoints.find(point=>point.name===name))
  const route={id:'task-1',robotId:'robot-a',isSimulated:true,vertexIds:waypoints.map(point=>point.id)}
  const preview={id:'robot-a',hasPose:true,positionSource:'preview',x:waypoints[0].x,y:waypoints[0].y,yaw:0,state:'offline'}
  layer.setLiveRobots([preview],[route])
  const controller=layer.robotControllers.get('robot-a')
  const initial=controller.wrapper.position.clone()
  layer.update(1)
  const afterMove=controller.wrapper.position.clone()
  expect(afterMove.distanceTo(initial)).toBeGreaterThan(0)
  layer.setLiveRobots([preview],[route])
  expect(layer.robotControllers.get('robot-a')).toBe(controller)
  expect(controller.wrapper.position.equals(afterMove)).toBe(true)
  const actual={...preview,positionSource:undefined,hasTelemetry:true,x:4,y:5}
  layer.setLiveRobots([actual],[route])
  const actualPosition=controller.wrapper.position.clone()
  layer.update(1)
  expect(controller.wrapper.position.equals(actualPosition)).toBe(true)
 } finally { layer.dispose();load.mockRestore() }
})

it('draws the live Nav2 path and redraws it without rebuilding robots or replaying the reveal',()=>{
 const load=vi.spyOn(RobotRouteController.prototype,'load').mockResolvedValue()
 const layer=new RmfNavigationLayer({data:navigation,parent:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),routes:[],showRobotModels:true})
 try {
  layer.setLiveRobots([{id:'r1',hasPose:true,x:1,y:-5,yaw:0,state:'busy'}])
  const robot=layer.robotControllers.get('r1')
  const route=points=>({id:'T1',taskId:'T1',robotId:'r1',vertexIds:[],progress:0,livePoints:points})
  layer.setRoutes([route([{x:1,y:-5},{x:3,y:-5},{x:3,y:-8}])],{keepRobots:true})
  expect(layer.robotControllers.get('r1')).toBe(robot)
  expect(layer.routeEntries[0].points).toHaveLength(3)
  expect(layer.routeEntries[0].entranceAge).toBe(0)
  // Nav2 replans around another robot: a different path for the same task.
  layer.setRoutes([route([{x:1,y:-5},{x:2,y:-6},{x:3,y:-6},{x:3,y:-8}])],{keepRobots:true})
  expect(layer.robotControllers.get('r1')).toBe(robot)
  expect(layer.routeEntries[0].points).toHaveLength(4)
  expect(layer.routeEntries[0].entranceAge).toBe(3.2)
  expect(layer.getRobotMotion('r1').route).toBe(layer.routeEntries[0].points)
  expect(load).toHaveBeenCalledTimes(1)
 } finally { layer.dispose();load.mockRestore() }
})
