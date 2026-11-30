import { describe, expect, it } from 'vitest'
import { dashboardSnapshot } from '@/data/dashboardSnapshot.js'

describe('dashboard backend alignment', () => {
  it('uses the same task fields for calendar and the running route', () => {
    const today = new Date(2026, 10, 9)
    const robots = Array.from({length:7},(_,index)=>({ id:['C01','C02','M01','M02','W01','W02','W03'][index], levelName:'L1', status:index===0?'執行任務中':'離線', hasTelemetry:index===0 }))
    const record = { id:'uuid-1', taskCode:'T0001', taskType:'medication_delivery', source:'ward_a_1', destination:'reception_back', scheduledAt:new Date(2026,10,9,10).toISOString(), assignedRobot:'C01', status:'running' }
    const graph = { namedWaypoints:[{id:'v1',name:'ward_a_1'},{id:'v3',name:'reception_back'}], vertices:[{id:'v1',name:'ward_a_1'},{id:'v2',name:'left_junction'},{id:'v3',name:'reception_back'}], lanes:[{from:'v1',to:'v2'},{from:'v2',to:'v3'}] }
    const result = dashboardSnapshot({ robots }, [record], graph, today)
    expect(result.robots).toHaveLength(7)
    expect(Object.keys(result.progressByRobot)).toHaveLength(7)
    expect(result.calendarDates.find(day=>day.today).items[0]).toMatchObject({assignee:'C01',route:'Ward A → Nurse Reception'})
    expect(result.progressByRobot['C01'].steps.map(step=>step.location)).toEqual(['—','Ward A','Nurse Reception'])
    expect(result.progressByRobot['C01'].steps.map(step=>step.role)).toEqual(['currentLocation','source','destination'])
    expect(result.completion).toMatchObject({completed:0,total:1,percentage:0})
  })

  it('cycles through robots carrying out tasks, most urgent first, and skips assigned ones', () => {
    const today = new Date(2026, 10, 9)
    const ids = ['C01','C02','M01']
    const robots = ids.map((id,index)=>({ id, levelName:'L1', status:'待命', hasTelemetry:true, x:index, y:0, yaw:0 }))
    const graph = { namedWaypoints:[{id:'v1',name:'ward_a_1',x:5,y:0},{id:'v2',name:'reception_back',x:6,y:0}], vertices:[{id:'v1',name:'ward_a_1',x:5,y:0},{id:'v2',name:'reception_back',x:6,y:0}], lanes:[{from:'v1',to:'v2'}] }
    const task = (id, robot, status, priority) => ({ id, taskCode:id, taskType:'medication_delivery', source:'ward_a_1', destination:'reception_back', scheduledAt:new Date(2026,10,9,10).toISOString(), assignedRobot:robot, status, priority })
    const result = dashboardSnapshot({ robots }, [task('T1','C01','assigned','emergency'), task('T2','C02','running','high'), task('T3','M01','running','normal')], graph, today)
    expect(result.progressRotation).toEqual(['C02','M01'])
    expect(result.progressByRobot['C02']).toMatchObject({ taskId:'T2', taskStatus:'executing' })
    expect(result.progressByRobot['C02'].steps.map(step=>step.role)).toEqual(['currentLocation','source','destination'])
    expect(result.progressByRobot['C01']).toMatchObject({ taskId:'—', emptyMessageKey:'noActiveTask' })
  })

  it('marks the source done once the running robot has been there', () => {
    const graph = { namedWaypoints:[{id:'v1',name:'ward_a_1',x:0,y:0},{id:'v2',name:'reception_back',x:9,y:0}], vertices:[{id:'v1',name:'ward_a_1',x:0,y:0},{id:'v2',name:'reception_back',x:9,y:0}], lanes:[{from:'v1',to:'v2'}] }
    const record = { id:'T1', taskCode:'T1', taskType:'medication_delivery', source:'ward_a_1', destination:'reception_back', assignedRobot:'C01', status:'running' }
    const reached = new Set()
    const at = x => ({ robots:[{ id:'C01', levelName:'L1', status:'執行任務中', hasTelemetry:true, x, y:0, yaw:0 }] })
    expect(dashboardSnapshot(at(0), [record], graph, new Date(), reached).progressByRobot['C01'].steps[1].status).toBe('completed')
    expect(dashboardSnapshot(at(5), [record], graph, new Date(), reached).progressByRobot['C01'].steps[1].status).toBe('completed')
  })
})
