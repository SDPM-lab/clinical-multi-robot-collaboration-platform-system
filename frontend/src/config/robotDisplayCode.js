// The backend robot ID is the display code itself (C01…W03, the PPO's logical IDs).
// Demo data (R01…) and ROS names (hospital_robot_1…) are mapped to it.
export const robotDisplayCodes = Object.freeze(['C01', 'C02', 'M01', 'M02', 'W01', 'W02', 'W03'])

const codeById = Object.freeze(Object.fromEntries(
  robotDisplayCodes.flatMap((code, index) => {
    const number = String(index + 1)
    const robotNumber = String(index + 1).padStart(2, '0')
    return [
      [`R${robotNumber}`, code],
      [`hospital_robot_${number}`, code],
    ]
  }),
))

export const robotDisplayCode = id => {
  const normalizedId = String(id ?? '').replace(/^\/+/, '')
  const match = /^hospital_robot_([1-7])$/.exec(normalizedId)
  return codeById[normalizedId] || (match ? robotDisplayCodes[Number(match[1]) - 1] : normalizedId || '—')
}

export const robotDisplayIndex = id => robotDisplayCodes.indexOf(robotDisplayCode(id))
