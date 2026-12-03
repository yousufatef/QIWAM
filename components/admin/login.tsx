'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { admin, request } from './shared'

export function AdminLogin() {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const data = new FormData(event.currentTarget)
    try {
      await request('/login', 'POST', { email: data.get('email'), password: data.get('password') })
      router.replace('/admin')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : admin.failed)
    } finally {
      setBusy(false)
    }
  }
  return <div className="stack">
    <h1>{admin.login}</h1>
    <form onSubmit={signIn} className="panel stack">
      <label>{admin.email}<input name="email" type="email" autoComplete="username" required /></label>
      <label>{admin.password}<input name="password" type="password" autoComplete="current-password" required /></label>
      <button disabled={busy}>{admin.signIn}</button>
      <p role="status" className="error">{message}</p>
    </form>
  </div>
}
