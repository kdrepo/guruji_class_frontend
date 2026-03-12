import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout';

const HomePage = lazy(() => import('./pages/HomePage'));
const LecturePage = lazy(() => import('./pages/LecturePage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const BookNavigationPage = lazy(() => import('./pages/BookNavigationPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));

function App() {
  return (
    <Router>
      <Suspense fallback={<div>Loading...</div>}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/lecture/:id" element={<LecturePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/books" element={<BookNavigationPage />} />
            <Route path="/books/:bookId" element={<BookNavigationPage />} />
            <Route path="/books/:bookId/subheading/:subheadingId" element={<BookNavigationPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
          </Route>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
