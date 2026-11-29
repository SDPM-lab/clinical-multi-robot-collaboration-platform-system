import { describe, expect, it } from 'vitest'
import { robotDisplayCode, robotDisplayCodes, robotDisplayIndex } from '@/config/robotDisplayCode.js'

describe('robot display codes', () => {
  it('uses the type prefix and per-type sequence for the seven configured robots', () => {
    expect(robotDisplayCodes).toEqual(['C01', 'C02', 'M01', 'M02', 'W01', 'W02', 'W03'])
    expect(['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07'].map(robotDisplayCode)).toEqual(robotDisplayCodes)
  })

  it('uses backend robot IDs as they are and maps ROS names to them', () => {
    // The backend ID is the PPO logical ID, which is the display code itself.
    expect(robotDisplayCodes.map(robotDisplayCode)).toEqual(robotDisplayCodes)
    expect(Array.from({ length: 7 }, (_, index) => `hospital_robot_${index + 1}`).map(robotDisplayCode))
      .toEqual(robotDisplayCodes)
    expect(robotDisplayCode('/hospital_robot_3')).toBe('M01')
    expect(robotDisplayCode('new-robot')).toBe('new-robot')
    expect(robotDisplayIndex('W02')).toBe(5)
  })
})
