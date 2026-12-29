// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { catalog, getLocale, setLocale } from './i18n'

afterEach(() => {
  cleanup()
  setLocale('en-US')
  localStorage.clear()
  vi.unstubAllGlobals()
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
