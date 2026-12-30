import { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppContext } from '../context/AppContext';

const Navbar = () => {
  const navigate = useNavigate();
  const { user, logout, openAuthModal } = useContext(AppContext);

  const firstName = user?.name ? user.name.trim().split(' ')[0] : '';

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white font-bold shadow-sm">
            JP
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            Job<span className="text-blue-600">Portal</span>
          </span>
        </Link>

        {user ? (
          <div className="flex items-center gap-3 sm:gap-5">
            {user.role === 'recruiter' ? (
              <Link
                to="/dashboard"
                className="text-sm font-medium text-slate-700 hover:text-blue-600 transition"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/applications"
                className="text-sm font-medium text-slate-700 hover:text-blue-600 transition"
              >
                Applied Jobs
              </Link>
            )}

            <span className="hidden text-slate-300 sm:inline">|</span>

            <span className="hidden text-sm text-slate-600 sm:inline">
              Hi, <span className="font-semibold text-slate-900">{firstName}</span>
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Logout
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => openAuthModal('recruiter')}
              className="text-sm font-medium text-slate-600 hover:text-blue-600 transition"
            >
              Recruiter Login
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('candidate')}
              className="rounded-full bg-blue-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
            >
              Login
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;