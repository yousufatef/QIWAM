export function createMutationQueue() {
  let tail = Promise.resolve()
  return function enqueue<Result>(mutate: () => Promise<Result> | Result) {
    const result = tail.then(mutate)
    tail = result.then(() => undefined, () => undefined)
    return result
  }
}
