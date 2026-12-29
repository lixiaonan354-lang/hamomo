// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { beforeAll, afterEach, expect, it, vi } from 'vitest'
import { render, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { advance, makeReport, runDemo, scenarioConfig } from '@hamomo/shared'
import Verdict from './Verdict'
let s = makeReport(scenarioConfig('campus'), 'sim')
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }))
  await runDemo(s.config, (e) => (s = advance(s, e)), new AbortController().signal, 1)
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
afterEach(cleanup)
it('filters fixes, toggles quick wins and resets the projection without changing the source', async () => {
  const user = userEvent.setup()
  const { container } = render(<Verdict s={s} />)
  const inPanel = (selector: string) => within(container.querySelector<HTMLElement>(selector)!)
  const controls = () => screen.getAllByRole('switch')
  const score = () =>
    Number(
      container.querySelector('.gauge-reading strong')!.getAttribute('aria-label')!.split(' ').at(-1),
    )
  expect(controls()).toHaveLength(s.plans!.length)
  const before = score()
  await user.click(inPanel('.simulator').getByRole('button', { name: 'Simulate quick wins' }))
  expect(score()).toBeGreaterThan(before)
  expect(controls().filter((n) => n.getAttribute('aria-checked') === 'true')).toHaveLength(
    s.plans!.filter((p) => p.priority === 'quickWin').length,
  )
  await user.click(inPanel('.simulator').getByRole('button', { name: 'Reset' }))
  expect(score()).toBe(before)
  await user.click(inPanel('.filter-options').getByRole('button', { name: 'Experience' }))
  expect(controls()).toHaveLength(s.plans!.filter((p) => p.area === 'experience').length)
  await user.click(inPanel('.verdict-actions').getByRole('button', { name: 'Strict' }))
  expect(inPanel('.verdict-actions').getByRole('button', { name: 'Strict' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})
it('opens the requested issue and exposes print and download options in an independent locale', async () => {
  const user = userEvent.setup()
  const { container } = render(<Verdict s={s} focusIssue="QA-01" />)
  expect(container.querySelector('.fix-card.expanded')?.id).toBe('fix-QA-01')
  expect(container.querySelector('.patch code')).toHaveTextContent('.lesson-grid')
  await user.click(
    within(container.querySelector<HTMLElement>('.verdict-actions')!).getByRole('button', {
      name: 'Export report',
    }),
  )
  const modal = within(screen.getByRole('dialog'))
  await user.click(modal.getByRole('button', { name: '日本語' }))
  expect(modal.getByRole('button', { name: '日本語' })).toHaveAttribute('aria-pressed', 'true')
  expect(modal.getByRole('button', { name: 'Print / Save PDF' })).toBeVisible()
  expect(modal.getByRole('button', { name: 'Markdown' })).toBeVisible()
})
