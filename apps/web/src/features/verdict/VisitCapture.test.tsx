// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { makeReport, scenarioConfig } from '@hamomo/shared'
import { setLocale } from '../../i18n'
import { VisitCapture } from './VisitCapture'

const id = 'HM-00001'
function snapshot() {
  const s = makeReport({ ...scenarioConfig('campus'), scenario: undefined, duration: 'rapid' }, 'a1')
  s.explorers = [
    { action: 'inspect', citizenId: id, at: 20, screenshot: '/api/missions/a1/artifacts/b2' },
    { action: 'audit', citizenId: id, at: 50, screenshot: '/api/missions/a1/artifacts/c3' },
  ]
  return s
}
afterEach(() => {
  cleanup()
  setLocale('en-US')
})

it('only offers a capture for this citizen in this mission', () => {
  const report = snapshot()
  const view = render(<VisitCapture report={report} id="HM-00002" />)
  expect(screen.queryByRole('button')).toBeNull()
  report.explorers[0]!.screenshot = 'https://other.example/picture'
  report.explorers[1]!.screenshot = '/api/missions/aaa/artifacts/c3'
  view.rerender(<VisitCapture report={report} id={id} />)
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.queryByRole('img')).toBeNull()
})
it('opens a legacy report on demand, switches views and handles a missing capture', () => {
  setLocale('zh-CN')
  const dialog = HTMLDialogElement.prototype
  Object.defineProperties(dialog, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false
      },
    },
  })
  try {
    render(<VisitCapture report={snapshot()} id={id} />)
    expect(screen.queryByRole('img')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /查看截图/ }))
    expect(screen.getByRole('img')).toHaveAttribute('src', '/api/missions/a1/artifacts/b2')
    fireEvent.click(screen.getByRole('button', { name: '检查后' }))
    const shot = screen.getByRole('img')
    expect(shot).toHaveAttribute('src', '/api/missions/a1/artifacts/c3')
    fireEvent.error(shot)
    expect(screen.getByText('无截图')).toBeInTheDocument()
  } finally {
    cleanup()
    Reflect.deleteProperty(dialog, 'showModal')
    Reflect.deleteProperty(dialog, 'close')
  }
})
