'use client'

export default function AdminError({ reset }: { reset: () => void }) {
  return <section className="panel stack" role="alert">
    <h1>Catalog workspace unavailable</h1>
    <p>The workspace could not load. Try again to reconnect.</p>
    <div><button type="button" onClick={reset}>Try again</button></div>
  </section>
}
