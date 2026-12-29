// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { advance, locales, makeReport, runDemo, scenarioConfig } from '@hamomo/shared'
import { catalog, setLocale } from '../../i18n'
import SocietyPlaza from './SocietyPlaza'

let s = makeReport(scenarioConfig('campus'), 'test')
beforeAll(async () => {
  await runDemo(
    s.config,
    (e) => {
      s = advance(s, e)
    },
    new AbortController().signal,
    1,
  )
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }))
})
afterEach(() => {
  cleanup()
  setLocale('en-US')
})
it.each(locales)('localizes the same thread and radar in %s', (locale) => {
  setLocale(locale)
  render(<SocietyPlaza s={s} />)
  expect(screen.getByText(s.posts[0]!.message[locale])).toBeVisible()
  expect(screen.getByText(catalog.expRadar[locales.indexOf(locale)]!)).toBeVisible()
})
it('switches language, opens a tested citizen journey and follows their linked evidence', async () => {
  const user = userEvent.setup()
  const { container } = render(<SocietyPlaza s={s} />)
  await user.selectOptions(screen.getByLabelText('Translate feed'), 'ja-JP')
  expect(screen.getByText(s.posts[0]!.message['ja-JP'])).toBeVisible()
  await user.click(container.querySelector('.post-author')!)
  expect(screen.getByText('Citizen dossier')).toBeVisible()
  expect(screen.getByText('Recorded journey')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Close' }))
  await user.click(screen.getAllByLabelText('View QA-01 evidence')[0]!)
  expect(screen.getByText(s.bugs[0]!.detail)).toBeVisible()
})
it('filters posts, shows matching replies, and allows a segment change', async () => {
  const user = userEvent.setup()
  const { container } = render(<SocietyPlaza s={s} />)
  await user.click(screen.getByRole('button', { name: 'Bug alert' }))
  expect(container.querySelectorAll('.post')).toHaveLength(s.bugs.length)
  expect(container.querySelectorAll('.reply')).toHaveLength(0)
  await user.click(screen.getByRole('button', { name: 'Filter' }))
  await user.selectOptions(screen.getByLabelText('Device'), 'ios')
  await user.selectOptions(screen.getByLabelText('Aesthetic'), 'minimal')
  await user.click(screen.getByRole('button', { name: 'Reset' }))
  expect(container.querySelectorAll('.reply').length).toBeGreaterThan(0)
  await user.selectOptions(screen.getByLabelText('Compare a segment'), 'subway')
  expect(container.querySelector('.radar svg')).toHaveAccessibleName(
    new RegExp('Smoothness ' + s.experience!.segments.subway!.scores.smoothness),
  )
})
