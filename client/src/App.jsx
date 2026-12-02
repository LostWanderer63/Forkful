import { Route, Routes, useLocation } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import Header from './components/Header';
import RequireAuth from './components/RequireAuth';
import Browse from './pages/Browse';
import RecipeDetail from './pages/RecipeDetail';
import RecipeForm from './pages/RecipeForm';
import { Login, Register } from './pages/Auth';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Feed from './pages/Feed';
import Cooks from './pages/Cooks';
import Collections from './pages/Collections';
import CollectionDetail from './pages/CollectionDetail';
import Admin from './pages/Admin';
import NotFound from './pages/NotFound';

const authed = (page, options = {}) => <RequireAuth {...options}>{page}</RequireAuth>;

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Header />
      <main id="main">
        <ErrorBoundary key={pathname}>
        <Routes>
          <Route path="/" element={<Browse />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/recipes/new" element={authed(<RecipeForm />)} />
          <Route path="/recipes/:id" element={<RecipeDetail />} />
          <Route path="/recipes/:id/edit" element={authed(<RecipeForm />)} />
          <Route path="/users/:id" element={<Profile />} />
          <Route path="/cooks" element={<Cooks />} />
          <Route path="/feed" element={authed(<Feed />)} />
          <Route path="/collections" element={authed(<Collections />)} />
          <Route path="/collections/:id" element={<CollectionDetail />} />
          <Route path="/settings" element={authed(<Settings />)} />
          <Route path="/admin" element={authed(<Admin />, { admin: true })} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </ErrorBoundary>
      </main>
      <footer className="site-footer">
        <div className="container">
          <span>© {new Date().getFullYear()} Forkful</span>
          <span>Cook, share, repeat.</span>
        </div>
      </footer>
    </>
  );
}
