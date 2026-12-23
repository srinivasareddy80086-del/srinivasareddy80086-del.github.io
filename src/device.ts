// What this device and connection can handle, checked once before the 3D world loads.
// Kept free of three.js so Quick View can use it without downloading the 3D chunk.

export interface DeviceProfile {
  webgl: boolean
  /** Software rendering, very little memory or an old mobile GPU: offer Quick View first. */
  weak: boolean
  /** Data saver on, or a 2G/3G connection: offer Quick View first. */
  slowNet: boolean
  /** Starting graphics quality: 2 full, 1 lighter, 0 minimal. Frame drops lower it further. */
  tier: 0 | 1 | 2
  renderer: string
}

interface NavExtras {
  deviceMemory?: number
  connection?: { saveData?: boolean; effectiveType?: string }
}

let cached: DeviceProfile | null = null

export function deviceProfile(): DeviceProfile {
  if (cached) return cached
  const nav = navigator as Navigator & NavExtras
  let webgl = false
  let caveat = false
  let renderer = ''
  try {
    const c = document.createElement('canvas')
    webgl = !!(c.getContext('webgl2') || c.getContext('webgl'))
    if (webgl) {
      // A browser that would fall back to software rendering refuses this context.
      const probe = document.createElement('canvas')
      const gl = probe.getContext('webgl', { failIfMajorPerformanceCaveat: true }) as WebGLRenderingContext | null
      if (!gl) caveat = true
      else {
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        renderer = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
        gl.getExtension('WEBGL_lose_context')?.loseContext()
      }
    }
  } catch {
    webgl = false
  }
  const software = caveat || /swiftshader|llvmpipe|softpipe|basic render|software/i.test(renderer)
  const oldMobileGpu = /mali-(4\d\d|t[6-7]\d\d)|adreno \(tm\) [2-4]\d\d|powervr sgx|videocore/i.test(renderer)
  const mem = nav.deviceMemory
  const cores = navigator.hardwareConcurrency || 4
  const weak = software || oldMobileGpu || (mem !== undefined && mem <= 2) || cores <= 2
  const conn = nav.connection
  const slowNet = !!conn && (!!conn.saveData || ['slow-2g', '2g', '3g'].includes(conn.effectiveType ?? ''))
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  const tier: 0 | 1 | 2 = weak ? 0 : coarse || (mem !== undefined && mem <= 4) || cores <= 4 ? 1 : 2
  cached = { webgl, weak, slowNet, tier, renderer }
  return cached
}

const CHOICE_KEY = 'view3dChosen'
/** The visitor chose the 3D experience on this device despite the warning. */
export const chose3D = () => {
  try {
    return localStorage.getItem(CHOICE_KEY) === '1'
  } catch {
    return false
  }
}
export const remember3D = () => {
  try {
    localStorage.setItem(CHOICE_KEY, '1')
  } catch {
    /* private mode */
  }
}

/** A phone-sized screen: a narrow window, or a touch screen whose short side is phone-sized. */
export const isPhone = () => {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  return innerWidth <= 600 || (coarse && Math.min(screen.width, screen.height) <= 600)
}
