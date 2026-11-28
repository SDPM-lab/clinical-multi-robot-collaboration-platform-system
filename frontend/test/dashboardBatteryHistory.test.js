import { expect, it } from 'vitest'
import { hourlyObservedBatteryHistory, readObservedBatteryHistory, saveObservedBatteryHistory } from '@/data/dashboardBatteryHistory.js'

it('shows no readings until real telemetry exists', () => {
  expect(hourlyObservedBatteryHistory({}, ['C01'])).toEqual({ floor1: [], floor2: [], floor3: [] })
})

it('keeps recorded values after a reload and an empty disconnected snapshot', () => {
  const timestamp = new Date(2026, 10, 20, 12, 1).getTime()
  const history = hourlyObservedBatteryHistory({ floor1: { C01: [{ timestamp, value: 51 }] } }, ['C01'])
  saveObservedBatteryHistory(history)
  const saved = readObservedBatteryHistory()
  expect(hourlyObservedBatteryHistory({}, ['C01'], saved)).toEqual(history)
  localStorage.clear()
})

it('averages each robot’s unique samples by local hour', () => {
  const at = (hour, minute) => new Date(2026, 10, 20, hour, minute).getTime()
  const history = hourlyObservedBatteryHistory({
    floor1: {
      C01: [{ timestamp: at(13, 1), value: 80 }, { timestamp: at(13, 41), value: 79 }, { timestamp: at(14, 3), value: 78 }],
      C02: [{ timestamp: at(13, 20), value: 65 }],
    },
  }, ['C01', 'C02'])
  expect(history.floor1).toMatchObject([
    { hourStart: at(13, 0), time: '13:00', batteries: { C01: 79.5, C02: 65 }, sampleCounts: { C01: 2, C02: 1 } },
    { hourStart: at(14, 0), time: '14:00', batteries: { C01: 78, C02: null }, sampleCounts: { C01: 1 } },
  ])
  expect(history.floor2).toEqual([])
  const later = hourlyObservedBatteryHistory({
    floor1: { C01: [{ timestamp: at(15, 2), value: 77 }] },
  }, ['C01', 'C02'], history)
  expect(later.floor1.map(row => row.time)).toEqual(['13:00', '14:00', '15:00'])
  expect(later.floor1[0].batteries.C01).toBe(79.5)
  const trimmed = hourlyObservedBatteryHistory({
    floor1: { C01: [{ timestamp: at(13, 41), value: 79 }] },
  }, ['C01', 'C02'], history)
  expect(trimmed.floor1[0].batteries.C02).toBe(65)
  expect(trimmed.floor1[0].sampleCounts.C01).toBe(2)
  const updated = hourlyObservedBatteryHistory({
    floor1: { C01: [{ timestamp: at(13, 41), value: 79 }, { timestamp: at(13, 50), value: 75 }] },
  }, ['C01', 'C02'], trimmed)
  expect(updated.floor1[0].batteries.C01).toBe(78)
  expect(updated.floor1[0].sampleCounts.C01).toBe(3)
})
