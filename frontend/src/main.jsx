import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import './index.css'
import App from './App.jsx'
import AppLayout from './layouts/AppLayout.jsx'
import DiscoverPage from './pages/DiscoverPage.jsx'
import IssueDetailsPage from './pages/IssueDetailsPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/profile" replace />} />

        <Route path="/" element={<AppLayout />}>
          <Route path="discover" element={<DiscoverPage />} />
          <Route
            path="issues/:owner/:repo/:number"
            element={<IssueDetailsPage />}
          />
          <Route path="profile" element={<App />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
