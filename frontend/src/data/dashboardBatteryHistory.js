const floorIds = ['floor1', 'floor2', 'floor3']
const historyKey = 'medisync-observed-ros-battery-v1'

export function readObservedBatteryHistory() {
  try {
    const stored = JSON.parse(localStorage.getItem(historyKey))
    return Object.fromEntries(floorIds.map(floor => [floor,
      Array.isArray(stored?.[floor]) ? stored[floor].filter(row =>
        Number.isFinite(row?.hourStart) && row.batteries && row.observedTimestamps).slice(-5) : [],
    ]))
  } catch {
    return {}
  }
}

export function saveObservedBatteryHistory(history) {
  try {
    localStorage.setItem(historyKey, JSON.stringify(history))
  } catch {
    // History remains available in memory when browser storage is disabled.
  }
}

const clockTime = timestamp => new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).format(timestamp)

export function hourlyObservedBatteryHistory(rollingHistory, robotIds, previous = {}) {
  return Object.fromEntries(floorIds.map(floor => {
    const readings = rollingHistory[floor] || {}
    const hourly = new Map((previous[floor] || []).map(row => [row.hourStart, structuredBatteryRow(row)]))
    for (const id of robotIds) {
      const points = [...(readings[id] || [])].sort((a, b) => a.timestamp - b.timestamp)
      for (const { timestamp, value } of points) {
        if (!Number.isFinite(timestamp) || !Number.isFinite(value)) continue
        const hour = new Date(timestamp)
        hour.setMinutes(0, 0, 0)
        const hourStart = hour.getTime()
        if (!hourly.has(hourStart)) {
          hourly.set(hourStart, {
            hourStart,
            time: clockTime(hour),
            batteries: Object.fromEntries(robotIds.map(id => [id, null])),
            observedTimes: Object.fromEntries(robotIds.map(id => [id, null])),
            observedTimestamps: {},
            totals: {},
            sampleCounts: {},
          })
        }
        const row = hourly.get(hourStart)
        if (timestamp <= (row.observedTimestamps[id] ?? -Infinity)) continue
        row.totals[id] = (row.totals[id] ?? 0) + value
        row.sampleCounts[id] = (row.sampleCounts[id] ?? 0) + 1
        row.batteries[id] = row.totals[id] / row.sampleCounts[id]
        row.observedTimes[id] = clockTime(timestamp)
        row.observedTimestamps[id] = timestamp
      }
    }
    return [floor, [...hourly.values()].sort((a, b) => a.hourStart - b.hourStart).slice(-5)]
  }))
}

function structuredBatteryRow(row) {
  const recorded = Object.entries(row.batteries).filter(([, value]) => Number.isFinite(value))
  return {
    ...row,
    batteries: { ...row.batteries },
    observedTimes: { ...row.observedTimes },
    observedTimestamps: { ...row.observedTimestamps },
    // Older saved rows contain one recorded reading per robot.
    totals: { ...(row.totals ?? Object.fromEntries(recorded)) },
    sampleCounts: { ...(row.sampleCounts ?? Object.fromEntries(recorded.map(([id]) => [id, 1]))) },
  }
}
