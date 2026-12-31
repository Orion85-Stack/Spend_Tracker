import {
  getUser,
  login,
  signup,
  logout,
  handleAuthCallback,
  requestPasswordRecovery,
  updateUser,
  acceptInvite,
  AuthError,
} from '@netlify/identity'

const LEGACY_KEY = 'spendwell-v1'
const $ = (s) => document.querySelector(s)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const screen = $('#authScreen')
const body = $('#authBody')

function message(text, kind = 'error') {
  const el = $('#authMsg')
  if (!el) return
  el.className = `auth-msg ${kind}`
  el.textContent = text
}

function errorText(error, fallback) {
  if (error instanceof AuthError) {
    if (error.status === 401) return 'Incorrect email or password.'
    if (/not confirmed/i.test(error.message)) return 'Please confirm your email first — check your inbox for the link.'
    if (error.status === 429) return 'Too many attempts. Please wait a moment and try again.'
    return error.message || fallback
  }
  return fallback
}

function busy(form, on) {
  form.querySelectorAll('button,input').forEach((el) => (el.disabled = on))
}

// ---------- Auth screens ----------

function showLogin(note, kind) {
  screen.style.display = ''
  body.innerHTML = `
    <h2>Sign in</h2>
    <p class="auth-msg">Sign in to see your transactions on any device.</p>
    <form id="loginForm">
      <input name="email" type="email" placeholder="Email" autocomplete="email" required>
      <input name="password" type="password" placeholder="Password" autocomplete="current-password" required>
      <button class="btn" type="submit">Sign in</button>
    </form>
    <p class="auth-msg" id="authMsg"></p>
    <div class="auth-links"><button type="button" id="toSignup">Create an account</button><button type="button" id="toForgot">Forgot password?</button></div>`
  if (note) message(note, kind)
  $('#toSignup').onclick = () => showSignup()
  $('#toForgot').onclick = () => showForgot()
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault()
    const f = e.target
    busy(f, true)
    try {
      const user = await login(f.email.value.trim(), f.password.value)
      await enterApp(user)
    } catch (err) {
      message(errorText(err, 'Could not sign in. Please try again.'))
      busy(f, false)
    }
  }
}

function showSignup() {
  body.innerHTML = `
    <h2>Create your account</h2>
    <form id="signupForm">
      <input name="name" type="text" placeholder="Your name" autocomplete="name">
      <input name="email" type="email" placeholder="Email" autocomplete="email" required>
      <input name="password" type="password" placeholder="Password (at least 8 characters)" autocomplete="new-password" minlength="8" required>
      <button class="btn" type="submit">Create account</button>
    </form>
    <p class="auth-msg" id="authMsg"></p>
    <div class="auth-links"><button type="button" id="toLogin">Already have an account? Sign in</button></div>`
  $('#toLogin').onclick = () => showLogin()
  $('#signupForm').onsubmit = async (e) => {
    e.preventDefault()
    const f = e.target
    busy(f, true)
    try {
      const name = f.name.value.trim()
      const user = await signup(f.email.value.trim(), f.password.value, name ? { full_name: name } : undefined)
      if (user.emailVerified) return enterApp(user)
      showLogin('Account created. Check your email for a confirmation link, then sign in.', 'ok')
    } catch (err) {
      message(err instanceof AuthError && err.status === 403 ? 'New sign-ups are currently closed.' : errorText(err, 'Could not create the account.'))
      busy(f, false)
    }
  }
}

function showForgot() {
  body.innerHTML = `
    <h2>Reset your password</h2>
    <form id="forgotForm">
      <input name="email" type="email" placeholder="Email" autocomplete="email" required>
      <button class="btn" type="submit">Send reset link</button>
    </form>
    <p class="auth-msg" id="authMsg"></p>
    <div class="auth-links"><button type="button" id="toLogin">Back to sign in</button></div>`
  $('#toLogin').onclick = () => showLogin()
  $('#forgotForm').onsubmit = async (e) => {
    e.preventDefault()
    const f = e.target
    busy(f, true)
    try {
      await requestPasswordRecovery(f.email.value.trim())
      message('If that email has an account, a reset link is on its way.', 'ok')
    } catch (err) {
      message(errorText(err, 'Could not send the reset link.'))
    }
    busy(f, false)
  }
}

function showSetPassword(user, title) {
  body.innerHTML = `
    <h2>${esc(title)}</h2>
    <form id="pwForm">
      <input name="password" type="password" placeholder="New password (at least 8 characters)" autocomplete="new-password" minlength="8" required>
      <button class="btn" type="submit">Save password</button>
    </form>
    <p class="auth-msg" id="authMsg"></p>`
  $('#pwForm').onsubmit = async (e) => {
    e.preventDefault()
    const f = e.target
    busy(f, true)
    try {
      const updated = await updateUser({ password: f.password.value })
      await enterApp(updated || user)
    } catch (err) {
      message(errorText(err, 'Could not save the password.'))
      busy(f, false)
    }
  }
}

// ---------- Cloud sync ----------

const sync = { version: 0, timer: null, inFlight: false, dirty: false, state: null, conflict: false, retry: 1000, reason: null }

function setStatus(text, error = false) {
  const el = $('#syncStatus')
  if (!el) return
  el.textContent = text
  el.classList.toggle('error', error)
}

function toast(text) {
  const e = $('#toast')
  if (!e) return
  e.textContent = text
  e.classList.add('show')
  setTimeout(() => e.classList.remove('show'), 4000)
}

// `reason` tells the audit log about saves it cannot recognise from the data alone, such as a restored backup.
function cloudSave(state, reason) {
  sync.state = state
  if (reason) sync.reason = reason
  sync.dirty = true
  if (sync.conflict) return
  setStatus('Saving…')
  clearTimeout(sync.timer)
  sync.timer = setTimeout(flush, 700)
}

async function flush() {
  if (sync.inFlight || !sync.dirty || sync.conflict) return
  sync.inFlight = true
  sync.dirty = false
  const reason = sync.reason
  sync.reason = null
  let done = false
  try {
    const res = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ data: sync.state, baseVersion: sync.version, reason }),
    })
    if (res.status === 409) {
      sync.conflict = true
      setStatus('Changed on another device', true)
      if (confirm('Your data was updated on another device. Load the latest version? (Changes made here since your last save will be discarded.)')) location.reload()
      return
    }
    if (res.status === 401) {
      sync.dirty = true
      setStatus('Signed out — sign in again to save', true)
      return
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const saved = await res.json()
    done = true
    sync.version = saved.version
    if (saved.logged) window.dispatchEvent(new Event('spendwell:logged'))
    sync.retry = 1000
    if (sync.migrated) { try { localStorage.removeItem(LEGACY_KEY) } catch {} sync.migrated = false }
    if (!sync.dirty) setStatus('All changes saved')
  } catch {
    sync.dirty = true
    setStatus('Offline — retrying…', true)
    sync.retry = Math.min(sync.retry * 2, 30000)
    clearTimeout(sync.timer)
    sync.timer = setTimeout(flush, sync.retry)
  } finally {
    if (!done) sync.reason = sync.reason || reason
    sync.inFlight = false
  }
  if (sync.dirty && !sync.conflict) {
    clearTimeout(sync.timer)
    sync.timer = setTimeout(flush, 300)
  }
}

async function fetchRemote() {
  const res = await fetch('/api/state', { credentials: 'same-origin', cache: 'no-store' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

window.addEventListener('beforeunload', (e) => {
  if (sync.dirty || sync.inFlight) {
    flush()
    e.preventDefault()
    e.returnValue = ''
  }
})

// Pick up changes made on another device when returning to this tab.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !sync.state || sync.dirty || sync.inFlight || sync.conflict) return
  try {
    const remote = await fetchRemote()
    if (remote.version > sync.version && !sync.dirty && !sync.inFlight) location.reload()
  } catch {}
})

// ---------- Start ----------

let started = false

async function enterApp(user) {
  if (started) return
  body.innerHTML = '<p class="auth-loading">Loading your workspace…</p>'
  let remote
  try {
    remote = await fetchRemote()
  } catch {
    body.innerHTML = '<p class="auth-msg error">Could not load your data. Check your connection and try again.</p><button class="btn" id="retryLoad">Try again</button>'
    $('#retryLoad').onclick = () => enterApp(user)
    return
  }
  started = true
  sync.version = remote.version || 0

  let saved = remote.data
  let isNew = false
  if (!saved) {
    // First sign-in: bring over anything previously saved in this browser.
    isNew = true
    try { saved = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null') } catch {}
  }

  const name = user?.name || user?.email || ''
  $('#avatar').textContent = (name.trim()[0] || 'S').toUpperCase()
  $('#avatar').title = user?.email || ''
  $('#signOut').onclick = async () => {
    if ((sync.dirty || sync.inFlight) && !confirm('Some changes are still saving. Sign out anyway?')) return
    try { await logout() } catch {}
    location.reload()
  }

  const app = window.startSpendwell(saved, cloudSave)
  screen.style.display = 'none'
  setStatus('All changes saved')
  if (isNew) {
    app.persist()
    sync.migrated = !!saved
    if (saved) toast('Your existing data from this browser was saved to your account.')
  }
}

async function init() {
  try {
    const result = await handleAuthCallback()
    if (result?.type === 'recovery') return showSetPassword(result.user, 'Choose a new password')
    if (result?.type === 'invite') {
      body.innerHTML = `<h2>Accept your invitation</h2><form id="inviteForm"><input name="password" type="password" placeholder="Choose a password" minlength="8" required><button class="btn" type="submit">Create account</button></form><p class="auth-msg" id="authMsg"></p>`
      $('#inviteForm').onsubmit = async (e) => {
        e.preventDefault()
        try { await enterApp(await acceptInvite(result.token, e.target.password.value)) } catch (err) { message(errorText(err, 'Could not accept the invite.')) }
      }
      return
    }
    if (result?.user) return enterApp(result.user)
  } catch (err) {
    return showLogin(errorText(err, 'That link is invalid or has expired.'))
  }
  const user = await getUser()
  if (user) return enterApp(user)
  showLogin()
}

init()
