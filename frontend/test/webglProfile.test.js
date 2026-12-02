import { expect, it } from 'vitest'
import { overviewPixelRatio, webglProfile } from '@/three/webglProfile.js'

const safari = webglProfile('Mozilla/5.0 AppleWebKit/605.1.15 Version/26.6 Safari/605.1.15')
const chrome = webglProfile('Mozilla/5.0 AppleWebKit/537.36 Chrome/140 Safari/537.36')

it('limits Safari drawing-buffer area and glass transmission resolution', () => {
  expect(safari).toMatchObject({ antialias: false, powerPreference: 'default', transmissionResolutionScale: 0.5 })
  expect(overviewPixelRatio(safari, 960, 540, 2)).toBe(2)
  expect(overviewPixelRatio(safari, 1920, 1080, 2)).toBe(1)
  expect(overviewPixelRatio(safari, 3840, 2160, 1)).toBe(0.5)
  expect(overviewPixelRatio(safari, 800, 600, 1)).toBe(1)
})

it('keeps the existing quality settings on Chrome', () => {
  expect(chrome).toMatchObject({ antialias: true, powerPreference: 'high-performance', transmissionResolutionScale: 1 })
  expect(overviewPixelRatio(chrome, 1920, 1080, 3)).toBe(2)
})
