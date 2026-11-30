import { lazy } from 'react'
import { createHashRouter, type RouteObject } from 'react-router'
import App from './App'
import BoardPage from './pages/BoardPage'
import DetailPage from './pages/DetailPage'
import ListPage from './pages/ListPage'
import NewApplicationPage from './pages/NewApplicationPage'
import NotFoundPage from './pages/NotFoundPage'

// React.lazy + the <Suspense> in App: the Stats page becomes its own JS chunk.
const StatsPage = lazy(() => import('./pages/StatsPage'))

/** Exported on its own so tests can mount the same routes in a memory router. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <BoardPage /> },
      { path: 'applications', element: <ListPage /> },
      // A static segment ("new") wins over a param (":id"), whatever the order.
      { path: 'applications/new', element: <NewApplicationPage /> },
      { path: 'applications/:id', element: <DetailPage /> },
      { path: 'stats', element: <StatsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

/** Hash URLs (#/applications) work on static hosts like GitHub Pages without server rewrites. */
export function createAppRouter() {
  return createHashRouter(routes)
}
