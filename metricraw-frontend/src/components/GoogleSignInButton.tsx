import { useEffect, useRef, useState } from 'react'

type GoogleCredentialResponse = { credential: string }
type GoogleIdApi = {
  initialize: (options: {
    client_id: string
    callback: (response: GoogleCredentialResponse) => void
  }) => void
  renderButton: (element: HTMLElement, options: {
    type: 'icon'
    theme: 'outline'
    size: 'large'
    text: 'signin_with' | 'signup_with'
    shape: 'circle'
  }) => void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } }
  }
}

type Props = {
  mode: 'signin' | 'signup'
  onCredential: (credential: string) => void
}

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

export default function GoogleSignInButton({ mode, onCredential }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const onCredentialRef = useRef(onCredential)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState('')
  onCredentialRef.current = onCredential

  useEffect(() => {
    if (!CLIENT_ID) {
      setLoadError('Google sign-in needs VITE_GOOGLE_CLIENT_ID to be configured.')
      return
    }

    let active = true
    const render = () => {
      if (!active || !container.current || !window.google) return
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: ({ credential }) => onCredentialRef.current(credential),
      })
      window.google.accounts.id.renderButton(container.current, {
        type: 'icon',
        theme: 'outline',
        size: 'large',
        text: mode === 'signin' ? 'signin_with' : 'signup_with',
        shape: 'circle',
      })
      setReady(true)
    }

    const script = document.querySelector<HTMLScriptElement>('script[data-google-identity]')
    if (window.google) {
      render()
    } else if (script) {
      script.addEventListener('load', render)
      script.addEventListener('error', () => setLoadError('Google sign-in could not load. Check your connection and try again.'))
    } else {
      const nextScript = document.createElement('script')
      nextScript.src = 'https://accounts.google.com/gsi/client'
      nextScript.async = true
      nextScript.defer = true
      nextScript.dataset.googleIdentity = 'true'
      nextScript.onload = render
      nextScript.onerror = () => setLoadError('Google sign-in could not load. Check your connection and try again.')
      document.head.appendChild(nextScript)
    }

    return () => { active = false }
  }, [mode])

  return (
    <div className="au-google-wrap">
      <div className={`au-google${ready ? ' ready' : ''}`} ref={container} aria-label="Continue with Google" />
      {loadError && <p className="au-google-note" role="status">{loadError}</p>}
    </div>
  )
}
