import { useState, useEffect, useCallback, useContext, useMemo } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { AppContext } from '../context/AppContext';

const DOMAINS = [
  'Programming',
  'Data Science',
  'Designing',
  'Networking',
  'Management',
  'Marketing',
  'Cybersecurity',
];

const SUGGESTED_LOCATIONS = [
  'Bangalore',
  'Hyderabad',
  'Mumbai',
  'Pune',
  'Delhi NCR',
  'Washington',
  'Remote',
];

const EXPERIENCE_OPTIONS = [
  'Fresher',
  '0-1 years',
  '1-2 years',
  '1-3 years',
  '2-4 years',
  '3+ years',
];

const STATUS_OPTIONS = ['Submitted', 'Pending', 'Accepted', 'Rejected'];

const statusStyles = {
  Submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
};

const emptyForm = (company = '') => ({
  title: '',
  company,
  domain: 'Programming',
  location: '',
  experience: 'Fresher',
  applicationLink: '',
  description: '',
});

const Dashboard = () => {
  const { API_BASE, token, user, openAuthModal, fetchJobs, logout } = useContext(AppContext);

  const [activeTab, setActiveTab] = useState('jobs'); // 'jobs' | 'post' | 'applicants'
  const [myJobs, setMyJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(() => emptyForm(user?.companyName || ''));
  const [saving, setSaving] = useState(false);
  const [jobFilter, setJobFilter] = useState('all');

  const showMessage = (type, text) => {
    setFeedback({ type, text });
  };

  useEffect(() => {
    if (!editingId && user?.companyName && !form.company) {
      setForm((prev) => ({ ...prev, company: user.companyName }));
    }
  }, [user, editingId, form.company]);

  const loadDashboardData = useCallback(async () => {
    if (!token || user?.role !== 'recruiter') return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [jobsRes, appsRes] = await Promise.all([
        fetch(`${API_BASE}/opportunities/mine`, { headers }),
        fetch(`${API_BASE}/applications`, { headers }),
      ]);

      if (jobsRes.status === 401 || appsRes.status === 401) {
        logout();
        openAuthModal('recruiter');
        return;
      }

      const [jobsData, appsData] = await Promise.all([
        jobsRes.json().catch(() => []),
        appsRes.json().catch(() => []),
      ]);

      if (jobsRes.ok && Array.isArray(jobsData)) setMyJobs(jobsData);
      if (appsRes.ok && Array.isArray(appsData)) setApplications(appsData);
    } catch (err) {
      showMessage('error', err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [API_BASE, token, user?.role, logout, openAuthModal]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const applicantCountByJob = useMemo(() => {
    const map = {};
    for (const app of applications) {
      const id = app.opportunityId?._id || app.opportunityId;
      if (id) map[id] = (map[id] || 0) + 1;
    }
    return map;
  }, [applications]);

  const filteredApps = useMemo(() => {
    if (jobFilter === 'all') return applications;
    return applications.filter((a) => (a.opportunityId?._id || a.opportunityId) === jobFilter);
  }, [applications, jobFilter]);

  const stats = useMemo(() => {
    const pending = applications.filter(
      (a) => a.status === 'Submitted' || a.status === 'Pending'
    ).length;
    const accepted = applications.filter((a) => a.status === 'Accepted').length;
    return {
      jobs: myJobs.length,
      applicants: applications.length,
      pending,
      accepted,
    };
  }, [myJobs, applications]);

  const handleStartEdit = (job) => {
    setEditingId(job._id);
    setForm({
      title: job.title || '',
      company: job.company || user?.companyName || '',
      domain: job.domain || 'Programming',
      location: job.location || '',
      experience: job.experience || 'Fresher',
      applicationLink: job.applicationLink || '',
      description: job.description || '',
    });
    setFeedback({ type: '', text: '' });
    setActiveTab('post');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm(user?.companyName || ''));
    setFeedback({ type: '', text: '' });
  };

  const handleSaveJob = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });

    if (form.applicationLink.trim() && !/^https?:\/\//i.test(form.applicationLink.trim())) {
      showMessage('error', 'Application link must start with http:// or https://');
      return;
    }

    setSaving(true);
    try {
      const url = editingId
        ? `${API_BASE}/opportunities/${editingId}`
        : `${API_BASE}/opportunities`;
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Could not save job.');
      }

      if (editingId) {
        setMyJobs((prev) => prev.map((j) => (j._id === editingId ? data : j)));
        showMessage('success', 'Job updated successfully.');
      } else {
        setMyJobs((prev) => [data, ...prev]);
        showMessage('success', 'New job posted successfully.');
      }

      setEditingId(null);
      setForm(emptyForm(user?.companyName || ''));
      setActiveTab('jobs');
      fetchJobs();
    } catch (err) {
      showMessage('error', err.message || 'Failed to save job.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteJob = async (job) => {
    const confirmed = window.confirm(
      `Delete "${job.title}"? This will also remove its applications.`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`${API_BASE}/opportunities/${job._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Could not delete job.');
      }

      setMyJobs((prev) => prev.filter((j) => j._id !== job._id));
      setApplications((prev) =>
        prev.filter((a) => (a.opportunityId?._id || a.opportunityId) !== job._id)
      );
      showMessage('success', 'Job deleted successfully.');
      fetchJobs();
    } catch (err) {
      showMessage('error', err.message || 'Failed to delete job.');
    }
  };

  const handleStatusChange = async (appId, nextStatus) => {
    try {
      const res = await fetch(`${API_BASE}/applications/${appId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Could not update status.');
      }

      setApplications((prev) =>
        prev.map((a) => (a._id === appId ? { ...a, status: data.status || nextStatus } : a))
      );
      showMessage('success', `Application status updated to ${nextStatus}.`);
    } catch (err) {
      showMessage('error', err.message || 'Failed to update status.');
    }
  };

  if (!user || user.role !== 'recruiter') {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="mx-auto max-w-xl px-4 py-16">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h1 className="text-2xl font-bold text-slate-900">Recruiter Dashboard</h1>
            <p className="mt-2 text-sm text-slate-600">
              {user
                ? 'You are signed in as a candidate. Log out and sign in with a recruiter account to post jobs and review applicants.'
                : 'Sign in or create a recruiter account to post jobs and manage applicants.'}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              {!user && (
                <button
                  type="button"
                  onClick={() => openAuthModal('recruiter')}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition"
                >
                  Recruiter Login / Sign Up
                </button>
              )}
              <Link
                to="/"
                className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
              >
                Back to Jobs
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Recruiter Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">
              {user.companyName ? `${user.companyName} · ` : ''}
              {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(emptyForm(user.companyName || ''));
              setActiveTab('post');
              setFeedback({ type: '', text: '' });
            }}
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            + Post New Job
          </button>
        </div>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Posted Jobs</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{stats.jobs}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Applicants</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{stats.applicants}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              In Review
            </p>
            <p className="mt-2 text-2xl font-bold text-blue-600">{stats.pending}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Accepted</p>
            <p className="mt-2 text-2xl font-bold text-emerald-600">{stats.accepted}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-7 flex flex-wrap gap-2 border-b border-slate-200">
          {[
            { id: 'jobs', label: `Manage Jobs (${myJobs.length})` },
            { id: 'post', label: editingId ? 'Edit Job' : 'Post Job' },
            { id: 'applicants', label: `Applicants (${applications.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setFeedback({ type: '', text: '' });
              }}
              className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {feedback.text && (
          <div
            className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Manage Jobs Tab */}
        {activeTab === 'jobs' && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <div className="p-10 text-center text-sm text-slate-500">Loading your jobs...</div>
            ) : myJobs.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-700">No jobs posted yet.</p>
                <p className="mt-1 text-sm text-slate-500">
                  Post your first opening to start receiving candidate applications.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('post')}
                  className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
                >
                  Post a Job
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Job Title</th>
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5">Location</th>
                      <th className="px-5 py-3.5 text-center">Applicants</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myJobs.map((job) => (
                      <tr key={job._id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <Link
                            to={`/apply-job/${job._id}`}
                            className="font-semibold text-slate-900 hover:text-blue-600"
                          >
                            {job.title}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {job.company} · {job.experience || 'Fresher'}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
                            {job.domain}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-slate-600">{job.location}</td>
                        <td className="px-5 py-4 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setJobFilter(job._id);
                              setActiveTab('applicants');
                            }}
                            className="inline-flex min-w-[2rem] items-center justify-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            {applicantCountByJob[job._id] || 0}
                          </button>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(job)}
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteJob(job)}
                              className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Post / Edit Job Tab */}
        {activeTab === 'post' && (
          <form
            onSubmit={handleSaveJob}
            className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Job Listing' : 'Post a New Opportunity'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="text-sm font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Job Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Backend Developer Intern"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  placeholder="e.g. Acme Tech"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Category / Domain *
                </label>
                <select
                  value={form.domain}
                  onChange={(e) => setForm({ ...form, domain: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  {DOMAINS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Location *
                </label>
                <input
                  type="text"
                  list="job-locations"
                  required
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="e.g. Bangalore"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <datalist id="job-locations">
                  {SUGGESTED_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Experience Level
                </label>
                <select
                  value={form.experience}
                  onChange={(e) => setForm({ ...form, experience: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  {EXPERIENCE_OPTIONS.map((exp) => (
                    <option key={exp} value={exp}>
                      {exp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  External Apply Link (optional)
                </label>
                <input
                  type="url"
                  value={form.applicationLink}
                  onChange={(e) => setForm({ ...form, applicationLink: e.target.value })}
                  placeholder="https://company.com/careers/role"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Job Description *
                </label>
                <textarea
                  rows={5}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe responsibilities, tech stack, and eligibility..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Job'}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleCancelEdit();
                  setActiveTab('jobs');
                }}
                className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Applicants Tab */}
        {activeTab === 'applicants' && (
          <div className="mt-6">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-600">
                Showing <span className="font-semibold text-slate-900">{filteredApps.length}</span>{' '}
                application{filteredApps.length === 1 ? '' : 's'}
              </p>
              <select
                value={jobFilter}
                onChange={(e) => setJobFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="all">All posted jobs</option>
                {myJobs.map((job) => (
                  <option key={job._id} value={job._id}>
                    {job.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {loading ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Loading applicants...
                </div>
              ) : filteredApps.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No applications received for the selected job yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-3.5">Candidate</th>
                        <th className="px-5 py-3.5">Role</th>
                        <th className="px-5 py-3.5">Phone</th>
                        <th className="px-5 py-3.5">Resume</th>
                        <th className="px-5 py-3.5">Applied</th>
                        <th className="px-5 py-3.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredApps.map((app) => (
                        <tr key={app._id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">{app.applicantName}</p>
                            <p className="text-xs text-slate-500">{app.email}</p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-800">
                              {app.opportunityId?.title || 'Deleted job'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {app.opportunityId?.location || ''}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-slate-600">{app.phone}</td>
                          <td className="px-5 py-4">
                            <a
                              href={app.resumeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              Open Resume
                            </a>
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-500">
                            {new Date(app.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="px-5 py-4">
                            <select
                              value={app.status}
                              onChange={(e) => handleStatusChange(app._id, e.target.value)}
                              className={`rounded-full border px-3 py-1 text-xs font-semibold outline-none ${
                                statusStyles[app.status] || statusStyles.Submitted
                              }`}
                            >
                              {STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Dashboard;