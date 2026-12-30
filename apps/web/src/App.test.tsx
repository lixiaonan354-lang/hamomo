// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { catalog, getLocale, setLocale } from './i18n'

afterEach(() => {
  cleanup()
  setLocale('en-US')
  localStorage.clear()
  document.querySelector('meta[name="hamomo-api"]')?.remove()
  vi.unstubAllGlobals()
})
it('keeps a live mobile draft through outages and only reenables an authorized launch', async () => {
  const meta = document.createElement('meta')
  meta.name = 'hamomo-api'
  document.head.append(meta)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width'),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  setLocale('zh-CN')
  let healthy = false
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/personas/personalities') return Response.json({})
    if (url === '/api/preview' && init?.method === 'POST')
      return Response.json({ primary: ['shop', 'checkout'], body: ['orders'] })
    if (init?.method === 'POST') throw Error('unrequested submission')
    if (url === '/api/health')
      return healthy
        ? Response.json({ service: 'hamomo', status: 'ok' })
        : new Response(null, { status: 503 })
    return Response.json([])
  })
  vi.stubGlobal('fetch', fetcher)
  const { container } = render(<App />)
  const retry = await screen.findByRole('button', { name: '重新连接' })
  const launch = container.querySelector('.launch-btn')
  expect(launch).toBeDisabled()
  expect(container.querySelector('.static-showcase')).toBeNull()
  const input = screen.getByPlaceholderText('https://your-app.com')
  const publicModes = screen.getByRole('combobox', { name: '测试方式' })
  expect(publicModes).toHaveDisplayValue('单次检查')
  expect([...publicModes.querySelectorAll('option')].map((el) => el.textContent)).toEqual([
    '单次检查',
    '巡检 + 观察 2 分钟',
    '巡检 + 观察 15 分钟',
  ])
  fireEvent.change(input, { target: { value: 'http://127.0.0.1:5000' } })
  const localModes = screen.getByRole('combobox', { name: '测试时长' })
  expect(localModes).toHaveDisplayValue('快速脉测 · 2 分钟')
  expect([...localModes.querySelectorAll('option')].map((el) => el.value)).toEqual([
    'rapid',
    'standard',
    'soak',
  ])
  const target = 'https://app.example/checkout'
  fireEvent.change(input, { target: { value: target } })
  const authorization = screen.getByRole('checkbox', { name: /我拥有该目标/ })
  expect(fetcher.mock.calls.some(([url]) => url === '/api/preview')).toBe(false)
  fireEvent.click(authorization)
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(launch).toBeDisabled()
  healthy = true
  fireEvent.click(retry)
  await waitFor(() => expect(launch).toHaveTextContent('启动任务'))
  await waitFor(() => expect(launch).toBeEnabled())
  expect(container.querySelector('.match-summary')).toHaveAttribute('data-category', 'shop')
  const requests = fetcher.mock.calls.filter(([url]) => url === '/api/preview')
  expect(requests).toHaveLength(1)
  expect(JSON.parse(String(requests[0]![1]?.body))).toEqual({ url: target, authorized: true })
  expect(screen.getByRole('combobox', { name: '产品类型' })).toHaveValue('autoChoice')
  expect(input).toHaveValue(target)
  expect(authorization).toBeChecked()
  const mode = screen.getByRole('combobox', { name: '测试方式' })
  expect(mode).toHaveValue('rapid')
  expect(mode).toHaveDisplayValue('单次检查')
  fireEvent.change(input, { target: { value: target + '/different' } })
  expect(authorization).not.toBeChecked()
  expect(launch).toBeDisabled()
  expect(
    fetcher.mock.calls.every(
      ([url, init]) => !init?.method || init.method === 'GET' || url === '/api/preview',
    ),
  ).toBe(true)
  expect(fetcher.mock.calls.filter(([url]) => url === '/api/preview')).toHaveLength(1)
})
it('switches the whole shell in place, persists preferences and respects the theme', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const user = userEvent.setup()
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Launchpad' })).toBeVisible()
  await user.selectOptions(screen.getByLabelText('Language'), 'zh-CN')
  expect(screen.getByRole('heading', { name: '启动台' })).toBeVisible()
  expect(document.documentElement.lang).toBe('zh-CN')
  await user.click(screen.getByRole('button', { name: '曜石深色' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('hamomo.theme')).toBe('dark')
  await user.selectOptions(screen.getByLabelText('语言'), 'ja-JP')
  expect(screen.getByRole('heading', { name: 'ランチパッド' })).toBeVisible()
  expect(localStorage.getItem('hamomo.language')).toBe('ja-JP')
  await user.click(screen.getByRole('button', { name: 'ライトセラミック' }))
  expect(document.documentElement.dataset.theme).toBe('light')
})
it('ships three translations of every key and resolves region variants', () => {
  expect(getLocale('zh-Hans')).toBe('zh-CN')
  expect(getLocale('ja')).toBe('ja-JP')
  expect(getLocale('pt')).toBe('en-US')
  for (const values of Object.values(catalog)) expect(values.filter((v) => v.trim())).toHaveLength(3)
})
