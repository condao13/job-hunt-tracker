import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { createAppRouter } from './router'
import './styles.css'

const queryClient = new QueryClient({
  defaultOptions: {
    // Data counts as fresh for 30 s: switching pages inside that window reuses the cache.
    queries: { staleTime: 30_000, retry: 1 },
  },
})

const router = createAppRouter()

// StrictMode renders components twice and runs effects twice in development, to surface
// effects that forget to clean up. It does nothing in the production build.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
