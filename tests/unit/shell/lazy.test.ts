import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { lazyPart, PartLoadError } from '../../../src/shell/lazy'

describe('loading one part', () => {
  it('shares a pending load, resolves a warm part without a loading frame, and keeps its component stable', async () => {
    const module = { default: () => createElement('h1', null, 'Ready') }
    const load = vi.fn().mockResolvedValue(module), part = lazyPart(load)
    const component = part.component, first = part.preload()
    expect(part.preload()).toBe(first)
    expect(part.ready()).toBe(false)
    expect(await first).toBe(module); expect(part.ready()).toBe(true)
    expect(part.component).toBe(component)
    expect(renderToString(createElement(part.component))).toBe('<h1>Ready</h1>')
    await part.preload(); expect(load).toHaveBeenCalledOnce()
  })
  it('forgets a failed background try and retries with a fresh lazy component', async () => {
    const load = vi.fn().mockRejectedValueOnce(new TypeError('Network failed')).mockResolvedValue({ default: () => null })
    const part = lazyPart(load), firstComponent = part.component
    await expect(part.preload()).rejects.toBeInstanceOf(PartLoadError)
    expect(part.ready()).toBe(false); expect(part.component).not.toBe(firstComponent)
    await part.preload()
    expect(load).toHaveBeenCalledTimes(2); expect(part.ready()).toBe(true)
  })
  it('marks only load failures, including a loader that throws immediately', async () => {
    const error = new Error('Loader failed'), part = lazyPart(() => { throw error })
    const failed = await part.preload().catch(error => error)
    expect(failed).toBeInstanceOf(PartLoadError)
    expect(failed.cause).toBe(error)
    expect(new Error('The page broke')).not.toBeInstanceOf(PartLoadError)
  })
})
