import { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { AppContext } from '../context/AppContext';

const statusStyles = {
  Submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
};

const Applications = () => {
  const { API_BASE, token, user, openAuthModal, logout } = useContext(AppContext);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token || user?.role !== 'candidate') {
      setApplications([]);
      return;
    }

    let cancelled = false;
    const loadApplications = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_BASE}/applications/mine`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          logout();
          openAuthModal('candidate');
          return;
        }
        const data = await res.json().catch(() => []);
        if (cancelled) return;
        if (!res.ok) {
          throw new Error(data.message || 'Could not load applications.');
        }
        setApplications(Array.isArray(data) ? data : []);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load applications.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadApplications();
    return () => {
      cancelled = true;
    };
  }, [API_BASE, token, user?.role, logout, openAuthModal]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Applied Jobs</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track the status of every job you have applied to.
          </p>
        </div>

        {!user ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <p className="text-sm text-slate-600">
              Sign in with your candidate account to view your submitted applications.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal('candidate')}
              className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition"
            >
              Candidate Login
            </button>
          </div>
        ) : user.role !== 'candidate' ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <p className="text-sm text-slate-600">
              You are logged in as a recruiter. Manage your posted jobs and applicants in the
              dashboard.
            </p>
            <Link
              to="/dashboard"
              className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition"
            >
              Open Recruiter Dashboard
            </Link>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Loading your applications...
              </div>
            ) : applications.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  You haven&apos;t applied to any jobs yet.
                </p>
                <Link
                  to="/"
                  className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
                >
                  Browse Jobs
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Company & Role</th>
                      <th className="px-5 py-3.5">Location</th>
                      <th className="px-5 py-3.5">Applied On</th>
                      <th className="px-5 py-3.5">Resume</th>
                      <th className="px-5 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applications.map((app) => {
                      const opp = app.opportunityId;
                      return (
                        <tr key={app._id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            {opp ? (
                              <Link
                                to={`/apply-job/${opp._id}`}
                                className="font-semibold text-slate-900 hover:text-blue-600"
                              >
                                {opp.title}
                              </Link>
                            ) : (
                              <span className="font-semibold text-slate-500">
                                Opportunity removed
                              </span>
                            )}
                            <p className="text-xs text-slate-500">{opp?.company || ''}</p>
                          </td>
                          <td className="px-5 py-4 text-slate-600">{opp?.location || '—'}</td>
                          <td className="px-5 py-4 text-slate-600">
                            {new Date(app.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="px-5 py-4">
                            <a
                              href={app.resumeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-blue-600 hover:underline"
                            >
                              Open Resume ↗
                            </a>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${
                                statusStyles[app.status] || statusStyles.Submitted
                              }`}
                            >
                              {app.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default Applications;