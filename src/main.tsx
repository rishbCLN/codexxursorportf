import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource/mrs-saint-delafield/400.css'
import '@fontsource/eb-garamond/latin-400.css'
import '@fontsource/eb-garamond/latin-500.css'
import '@fontsource/eb-garamond/latin-400-italic.css'
// IPA for the dictionary line under the hero word.
import '@fontsource/eb-garamond/latin-ext-400-italic.css'
import '@fontsource/playfair-display/latin-700-italic.css'
import '@fontsource/playfair-display/latin-900.css'
import '@fontsource/alfa-slab-one/latin-400.css'
import '@fontsource/anton/latin-400.css'
import '@fontsource/josefin-sans/latin-700.css'
import '@fontsource/special-elite/latin-400.css'
import 'lenis/dist/lenis.css'
import App from './App'
import SceneBoundary from './SceneBoundary'
import { DevLeva } from './DevLeva'
import './styles.css'
import { projects } from './content'
import { startScrollPlan } from './scrollPlan'
import { START } from './workPath'
import { prefersReducedMotion } from './lib/motionPolicy'

// Root-level boundary so a single unexpected throw can never blank the whole
// page to black again — the user gets a readable message and a way to recover
// instead of a dead screen, and the error still lands in the console.
// The scroll plan writes every section's length before the first paint.
startScrollPlan(projects.length, 1 - START)

const rootFallback = (error: Error) => (
  <div
    role="alert"
    style={{
      minHeight: '100svh',
      display: 'grid',
      placeItems: 'center',
      padding: '2rem',
      background: '#050505',
      color: '#f4f1ea',
      fontFamily: 'system-ui, sans-serif',
      textAlign: 'center',
      gap: '1rem',
    }}
  >
    <div>
      <p style={{ fontSize: '1.1rem', margin: '0 0 0.75rem' }}>Something broke while rendering this page.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        style={{
          padding: '0.6rem 1.2rem',
          borderRadius: '999px',
          border: '1px solid #f4f1ea',
          background: 'transparent',
          color: '#f4f1ea',
          cursor: 'pointer',
        }}
      >
        Reload
      </button>
      <p style={{ margin: '1.25rem auto 0', maxWidth: '60ch', fontFamily: 'ui-monospace, monospace', fontSize: '0.72rem', lineHeight: 1.5, color: '#8f8c83', wordBreak: 'break-word' }}>
        {String(error?.message || error).slice(0, 300)}
      </p>
    </div>
  </div>
)

// CSS that tones motion down is scoped under this class (see motionPolicy).
if (prefersReducedMotion()) document.documentElement.classList.add('reduce-motion')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SceneBoundary label="root" fallback={rootFallback}>
      <App />
      {/* Vercel telemetry — no-ops locally, beacons to Vercel only in
          production. DevLeva renders nothing unless in dev with the ?perf /
          perfHud gate on, and its leva import is dropped from prod builds. */}
      <Analytics />
      <SpeedInsights />
      <DevLeva />
    </SceneBoundary>
  </StrictMode>,
)
