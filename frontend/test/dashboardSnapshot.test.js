import { describe, expect, it } from 'vitest'
import { dashboardSnapshot } from '@/data/dashboardSnapshot.js'

describe('dashboard backend alignment', () => {
  it('uses the same task fields for calendar and the running route', () => {
    const today = new Date(2026, 10, 9)
    const robots = Array.from({length:7},(_,index)=>({ id:index===0?'robot-a':index===1?'robot-b':`robot-hospital_robot_${index+1}`, levelName:'L1', status:index===0?'執行任務中':'離線', hasTelemetry:index===0 }))
    const record = { id:'uuid-1', taskCode:'T0001', taskType:'medication_delivery', source:'ward_a_1', destination:'reception_back', scheduledAt:new Date(2026,10,9,10).toISOString(), assignedRobot:'robot-a', status:'running' }
    const graph = { namedWaypoints:[{id:'v1',name:'ward_a_1'},{id:'v3',name:'reception_back'}], vertices:[{id:'v1',name:'ward_a_1'},{id:'v2',name:'left_junction'},{id:'v3',name:'reception_back'}], lanes:[{from:'v1',to:'v2'},{from:'v2',to:'v3'}] }
    const result = dashboardSnapshot({ robots }, [record], graph, today)
    expect(result.robots).toHaveLength(7)
    expect(Object.keys(result.progressByRobot)).toHaveLength(7)
    expect(result.calendarDates.find(day=>day.today).items[0]).toMatchObject({assignee:'C01',route:'Ward A → Nurse Reception'})
    expect(result.progressByRobot['robot-a'].steps.map(step=>step.location)).toEqual(['—','Ward A','Nurse Reception'])
    expect(result.progressByRobot['robot-a'].steps.map(step=>step.role)).toEqual(['currentLocation','source','destination'])
    expect(result.completion).toMatchObject({completed:0,total:1,percentage:0})
  })

  it('cycles through robots carrying out tasks, most urgent first, and skips assigned ones', () => {
    const today = new Date(2026, 10, 9)
    const ids = ['robot-a','robot-b','robot-hospital_robot_3']
    const robots = ids.map((id,index)=>({ id, levelName:'L1', status:'待命', hasTelemetry:true, x:index, y:0, yaw:0 }))
    const graph = { namedWaypoints:[{id:'v1',name:'ward_a_1',x:5,y:0},{id:'v2',name:'reception_back',x:6,y:0}], vertices:[{id:'v1',name:'ward_a_1',x:5,y:0},{id:'v2',name:'reception_back',x:6,y:0}], lanes:[{from:'v1',to:'v2'}] }
    const task = (id, robot, status, priority) => ({ id, taskCode:id, taskType:'medication_delivery', source:'ward_a_1', destination:'reception_back', scheduledAt:new Date(2026,10,9,10).toISOString(), assignedRobot:robot, status, priority })
    const result = dashboardSnapshot({ robots }, [task('T1','robot-a','assigned','emergency'), task('T2','robot-b','running','high'), task('T3','robot-hospital_robot_3','running','normal')], graph, today)
    expect(result.progressRotation).toEqual(['robot-b','robot-hospital_robot_3'])
    expect(result.progressByRobot['robot-b']).toMatchObject({ taskId:'T2', taskStatus:'executing' })
    expect(result.progressByRobot['robot-b'].steps.map(step=>step.role)).toEqual(['currentLocation','source','destination'])
    expect(result.progressByRobot['robot-a']).toMatchObject({ taskId:'—', emptyMessageKey:'noActiveTask' })
  })

  it('marks the source done once the running robot has been there', () => {
    const graph = { namedWaypoints:[{id:'v1',name:'ward_a_1',x:0,y:0},{id:'v2',name:'reception_back',x:9,y:0}], vertices:[{id:'v1',name:'ward_a_1',x:0,y:0},{id:'v2',name:'reception_back',x:9,y:0}], lanes:[{from:'v1',to:'v2'}] }
    const record = { id:'T1', taskCode:'T1', taskType:'medication_delivery', source:'ward_a_1', destination:'reception_back', assignedRobot:'robot-a', status:'running' }
    const reached = new Set()
    const at = x => ({ robots:[{ id:'robot-a', levelName:'L1', status:'執行任務中', hasTelemetry:true, x, y:0, yaw:0 }] })
    expect(dashboardSnapshot(at(0), [record], graph, new Date(), reached).progressByRobot['robot-a'].steps[1].status).toBe('completed')
    expect(dashboardSnapshot(at(5), [record], graph, new Date(), reached).progressByRobot['robot-a'].steps[1].status).toBe('completed')
  })
})
