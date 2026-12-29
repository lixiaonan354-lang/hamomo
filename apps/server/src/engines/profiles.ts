import type { Device, Network } from '@hamomo/shared'

export const viewports: Record<Device, { width: number; height: number }> = {
  ios: { width: 390, height: 844 },
  android: { width: 390, height: 844 },
  ipad: { width: 820, height: 1180 },
  mac: { width: 1440, height: 900 },
  windows: { width: 1440, height: 900 },
}
export const speed: Record<Network, { mbps: number; latency: number }> = {
  fiber: { mbps: 100, latency: 6 },
  '5g': { mbps: 45, latency: 18 },
  '4g': { mbps: 12, latency: 52 },
  subway: { mbps: 1.1, latency: 185 },
  delayed: { mbps: 4, latency: 335 },
}
export function ua(device: Device) {
  const platform = {
    ios: 'iPhone; CPU iPhone OS 17_4 like Mac OS X',
    android: 'Linux; Android 13',
    ipad: 'iPad; CPU OS 17_4 like Mac OS X',
    mac: 'Macintosh; Intel Mac OS X 10_15_7',
    windows: 'Windows NT 10.0; Win64; x64',
  }[device]
  return (
    'Mozilla/5.0 (' +
    platform +
    ') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 ' +
    (viewports[device].width < 1000 ? 'Mobile ' : '') +
    'Safari/537.36 Hamomo/1.0'
  )
}
