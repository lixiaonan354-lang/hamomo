// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CountField, parseCount } from './CountField'
afterEach(cleanup)
function Input() {
  const [value, setValue] = useState(10000)
  const [valid, setValid] = useState(true)
  return (
    <>
      <CountField label="Cohort" value={value} onChange={setValue} onValid={setValid} max={10000} />
      <output>{valid ? value : 'invalid'}</output>
    </>
  )
}
it('edits an exact count, rejects fractions and recovers without silently replacing it', () => {
  render(<Input />)
  const input = screen.getByRole('spinbutton', { name: 'Cohort' })
  const set = (value: string) => fireEvent.change(input, { target: { value } })
  const text = () => screen.getByRole('status').textContent
  set('２，３５７')
  expect(text()).toBe('2357')
  fireEvent.keyDown(input, { key: 'ArrowUp' })
  expect(text()).toBe('2358')
  fireEvent.click(screen.getByRole('button', { name: 'Decrease Cohort by one' }))
  expect(text()).toBe('2357')
  for (const v of ['1.5', '', '1,2', '10001', '-1', '0']) {
    set(v)
    expect(text()).toBe('invalid')
    expect(screen.getByRole('alert').textContent).toContain('10,000')
  }
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(text()).toBe('2357')
  fireEvent.keyDown(input, { key: 'Home' })
  expect(text()).toBe('1')
  fireEvent.change(screen.getByRole('slider'), { target: { value: 9999 } })
  expect(text()).toBe('9999')
  fireEvent.click(screen.getByRole('button', { name: 'Increase Cohort by one' }))
  expect(text()).toBe('10000')
  expect(parseCount('２０', 19)).toBeUndefined()
})

it('keeps a precise window still while dragging and re-centres at a step past its edge', () => {
  render(<Input />)
  const field = screen.getByRole('spinbutton')
  const slider = screen.getByRole('slider') as HTMLInputElement
  fireEvent.change(field, { target: { value: '2357' } })
  fireEvent.click(screen.getByRole('button', { name: 'Fine' }))
  expect([slider.min, slider.value, slider.max]).toEqual(['2307', '2357', '2407'])
  fireEvent.change(slider, { target: { value: '2407' } })
  expect([slider.min, slider.value, slider.max]).toEqual(['2307', '2407', '2407'])
  fireEvent.click(screen.getByRole('button', { name: 'Increase Cohort by one' }))
  expect([slider.min, slider.value, slider.max]).toEqual(['2358', '2408', '2458'])
  fireEvent.change(field, { target: { value: '7' } })
  expect([slider.min, slider.value, slider.max]).toEqual(['1', '7', '100'])
  fireEvent.click(screen.getByRole('button', { name: 'Full' }))
  expect([slider.min, slider.value, slider.max]).toEqual(['1', '7', '10000'])
  for (const n of ['1', '10', '100', '1,000', '5,000', '10,000']) {
    const preset = screen.getByRole('button', { name: 'Set Cohort to ' + n })
    fireEvent.click(preset)
    expect(preset.getAttribute('aria-pressed')).toBe('true')
    expect(slider.value).toBe(n.replace(',', ''))
  }
})

it('locks a squad of one without offering a misleading zoom control', () => {
  render(<CountField label="Squad" value={1} max={1} onChange={() => {}} onValid={() => {}} />)
  expect(screen.queryByRole('button', { name: 'Fine' })).toBeNull()
  expect((screen.getByRole('spinbutton') as HTMLInputElement).disabled).toBe(true)
  expect(screen.getAllByRole('button').every((el) => el.hasAttribute('disabled'))).toBe(true)
})
