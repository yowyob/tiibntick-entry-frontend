'use client'

/** Dernier filet : la mise en page elle-même a échoué, donc ni traductions ni styles ne sont garantis. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  const en = typeof window !== 'undefined' && window.location.pathname.startsWith('/en')
  return (
    <html lang={en ? 'en' : 'fr'}>
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0 }}>
        <div role="alert" style={{ textAlign: 'center', padding: 24 }}>
          <h1 style={{ fontSize: 22 }}>{en ? 'Something went wrong' : 'Une erreur est survenue'}</h1>
          <button type="button" onClick={reset} style={{ marginTop: 16, padding: '10px 18px', borderRadius: 8, border: 0, background: '#ea580c', color: '#fff', cursor: 'pointer' }}>
            {en ? 'Retry' : 'Réessayer'}
          </button>
        </div>
      </body>
    </html>
  )
}
