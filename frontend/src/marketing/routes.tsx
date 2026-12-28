import { Route } from 'react-router'
import FaqPage from './FaqPage'
import FeaturesPage from './FeaturesPage'
import HomePage from './HomePage'
import MarketingLayout from './MarketingLayout'

/**
 * The public marketing routes, used by the app and by the build-time prerender (src/prerender.tsx).
 * Imported eagerly, not lazily: the first client render must reproduce the prerendered HTML at once,
 * or a Suspense fallback would blank the page while a chunk loads.
 */
export function marketingRoutes() {
  return (
    <Route element={<MarketingLayout />}>
      <Route index element={<HomePage />} />
      <Route path="features" element={<FeaturesPage />} />
      <Route path="faq" element={<FaqPage />} />
    </Route>
  )
}
