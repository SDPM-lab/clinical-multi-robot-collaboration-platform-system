export function webglProfile(userAgent = globalThis.navigator?.userAgent || '') {
  const safari = /AppleWebKit/.test(userAgent) && /Safari/.test(userAgent) && !/Chrome|Chromium|Edg|OPR|Android/.test(userAgent)
  return {
    antialias: !safari,
    powerPreference: safari ? 'default' : 'high-performance',
    maxPixelRatio: 2,
    maxDrawingBufferPixels: safari ? 1920 * 1080 : Infinity,
    transmissionResolutionScale: safari ? 0.5 : 1,
  }
}

export function overviewPixelRatio(profile, width, height, devicePixelRatio) {
  return Math.min(devicePixelRatio, profile.maxPixelRatio, Math.sqrt(profile.maxDrawingBufferPixels / (width * height)))
}
