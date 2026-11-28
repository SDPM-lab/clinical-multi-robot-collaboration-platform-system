// One task's life (assigned -> running -> completed) as the backend reports it,
// checked against every panel that shows it, so they change state together.
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import navigation from '../public/generated/rmf-navigation.json'
import ClinicOverviewView from '@/views/ClinicOverviewView.vue'
import TaskProgressTimeline from '@/components/overview/TaskProgressTimeline.vue'
import OverviewCalendar from '@/components/overview/OverviewCalendar.vue'
import TaskScheduleSidebar from '@/components/dispatch/TaskScheduleSidebar.vue'
import { taskApi, toScheduleTask } from '@/services/taskApi.js'
import { adaptBackendHistoryTasks } from '@/data/scheduleHistory.js'
import { summarizeHistory } from '@/data/historyPresentation.js'
import { adaptLiveMapSnapshot, buildLiveMapRoutes, currentRobotTasks } from '@/data/liveMapSnapshot.js'
import { setLocale } from '@/i18n/index.js'

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); setLocale('zh-TW') })

const at = name => navigation.namedWaypoints.find(point => point.name === name)
const robot = (id, place) => ({ id, levelName: 'L1', status: '待命', hasTelemetry: true, battery: 90, x: at(place).x, y: at(place).y, yaw: 0, lastUpdate: new Date().toISOString() })
const record = (id, robotId, status, priority, extra = {}) => ({
  id, taskCode: id, taskType: 'medication_delivery', source: 'pharmacy', destination: 'ward_a_1', priority,
  assignedRobot: robotId, status, scheduledAt: new Date(Date.now() - 60_000).toISOString(), createdAt: new Date(Date.now() - 120_000).toISOString(), ...extra,
})

describe('a task moving through its lifecycle', () => {
  it('updates schedule card, live map, history and dashboard at the same moments', () => {
    const robots = { connection: { status: 'connected' }, robots: [robot('robot-a', 'lab')] }
    const phases = {
      assigned: record('T1', 'robot-a', 'assigned', 'normal'),
      running: record('T1', 'robot-a', 'running', 'normal', { startedAt: new Date().toISOString() }),
      completed: record('T1', 'robot-a', 'completed', 'normal', { startedAt: new Date(Date.now() - 30_000).toISOString(), finishedAt: new Date().toISOString() }),
    }
    const scheduleLabel = task => {
      if (['completed', 'failed', 'cancelled'].includes(task.status)) return null // removed from the schedule list
      const w = mount(TaskScheduleSidebar, { props: { date: toScheduleTask(task).date, tasks: [toScheduleTask(task)], robots: [] } })
      const label = w.find('.assignment-status').text()
      w.unmount()
      return label
    }
    const liveMap = task => {
      const { robots: live, tasks } = adaptLiveMapSnapshot(robots, [task])
      return { active: currentRobotTasks(tasks, live).map(t => t.id), routes: buildLiveMapRoutes(navigation, tasks, live).map(r => r.id) }
    }
    const history = task => summarizeHistory(adaptBackendHistoryTasks([task]))

    expect(scheduleLabel(phases.assigned)).toBe('已指派・待執行')
    expect(liveMap(phases.assigned)).toEqual({ active: [], routes: [] })
    expect(history(phases.assigned)).toMatchObject({ total: 0, completed: 0 })

    expect(scheduleLabel(phases.running)).toBe('已指派・已開始')
    expect(liveMap(phases.running)).toEqual({ active: ['T1'], routes: ['T1'] })
    expect(history(phases.running)).toMatchObject({ total: 0 })

    expect(scheduleLabel(phases.completed)).toBeNull()
    expect(liveMap(phases.completed)).toEqual({ active: [], routes: [] })
    expect(history(phases.completed)).toMatchObject({ total: 1, completed: 1 })
  })

  it('cycles Task progress through running robots, most urgent first, and drops them when done', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => navigation }))
    const snapshot = { connection: { status: 'connected' }, robots: [robot('robot-a', 'lab'), robot('robot-b', 'ecg_1'), robot('robot-hospital_robot_3', 'pantry')] }
    let records = [record('T1', 'robot-a', 'running', 'normal'), record('T2', 'robot-b', 'running', 'high'), record('T3', 'robot-hospital_robot_3', 'assigned', 'emergency')]
    vi.spyOn(taskApi, 'getRobotSnapshot').mockImplementation(async () => ({ ...snapshot, robots: snapshot.robots.map(entry => ({ ...entry, lastUpdate: new Date().toISOString() })) }))
    vi.spyOn(taskApi, 'getTaskRecords').mockImplementation(async () => records)

    const w = mount(ClinicOverviewView, { global: { stubs: { ClinicOverviewScene: true } } })
    await flushPromises()
    const progress = () => w.findComponent(TaskProgressTimeline)

    // The high-priority running robot first; the assigned-only robot is not in the cycle.
    expect(progress().props('modelValue')).toBe('robot-b')
    expect(progress().props('progressByRobot')['robot-b'].steps.map(step => step.role)).toEqual(['currentLocation', 'source', 'destination'])
    expect(progress().props('progressByRobot')['robot-hospital_robot_3'].emptyMessageKey).toBe('noActiveTask')
    // Every 5 seconds the next robot.
    vi.advanceTimersByTime(5000); await flushPromises()
    expect(progress().props('modelValue')).toBe('robot-a')
    vi.advanceTimersByTime(5000); await flushPromises()
    expect(progress().props('modelValue')).toBe('robot-b')

    // Choosing a robot holds the cycle for 10 seconds, then it carries on.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'], now: Date.now() })
    w.unmount()
    const held = mount(ClinicOverviewView, { global: { stubs: { ClinicOverviewScene: true } } })
    await flushPromises()
    const heldProgress = () => held.findComponent(TaskProgressTimeline)
    heldProgress().vm.$emit('update:modelValue', 'robot-a'); await flushPromises()
    vi.advanceTimersByTime(9000); await flushPromises() // the 5 s tick is skipped
    expect(heldProgress().props('modelValue')).toBe('robot-a')
    vi.advanceTimersByTime(1000); await flushPromises() // hold over at 10 s: the cycle moves on
    expect(heldProgress().props('modelValue')).toBe('robot-b')
    held.unmount()
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const again = mount(ClinicOverviewView, { global: { stubs: { ClinicOverviewScene: true } } })
    await flushPromises()

    // robot-b finishes: it leaves the cycle and the calendar shows it completed.
    records = records.map(entry => entry.id === 'T2' ? { ...entry, status: 'completed', finishedAt: new Date().toISOString() } : entry)
    vi.advanceTimersByTime(5000); await flushPromises()
    const againToday = again.findComponent(OverviewCalendar).props('dates').find(day => day.today)
    expect(againToday.items.find(item => item.id === 'T2').state).toBe('completed')
    expect(again.findComponent(TaskProgressTimeline).props('progressByRobot')['robot-b'].emptyMessageKey).toBe('noActiveTask')
    again.unmount()
  })
})
