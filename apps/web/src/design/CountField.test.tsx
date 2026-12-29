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
  fireEvent.click(screen.getAllByRole('button')[0]!)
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
  fireEvent.click(screen.getAllByRole('button')[1]!)
  expect(text()).toBe('10000')
  expect(parseCount('２０', 19)).toBeUndefined()
})
