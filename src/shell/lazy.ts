import { lazy, type ComponentType } from 'react'

export class PartLoadError extends Error {
  constructor(cause: unknown) {
    super('A part of GURU did not load.', { cause })
    this.name = 'PartLoadError'
  }
}
export function lazyPart<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  type Module = { default: T }
  let pending: Promise<Module> | undefined, ready: Module | undefined
  const makeComponent = () => lazy(() => ready
    // A warm file resolves synchronously, so React does not delay the first tap.
    ? { then: (resolve: (module: Module) => void) => resolve(ready!) } as unknown as Promise<Module>
    : preload())
  let component = makeComponent()
  const failed = (cause: unknown): never => {
    pending = undefined
    component = makeComponent()
    throw new PartLoadError(cause)
  }
  function preload(): Promise<Module> {
    pending ??= Promise.resolve().then(load).then(module => { ready = module; return module }, failed)
    return pending
  }
  return { get component() { return component }, preload, ready: () => !!ready }
}
