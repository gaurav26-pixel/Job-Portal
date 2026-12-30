import { useState, useEffect, useContext, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { AppContext } from '../context/AppContext';

const Applyjob = () => {
  const { id } = useParams();
  const { API_BASE, jobs, user, token, openAuthModal } = useContext(AppContext);

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [applicantName, setApplicantName] = useState('');
  const [phone, setPhone] = useState('');
  const [resumeLink, setResumeLink] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    setApplicantName(user?.name || '');
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    const loadJob = async () => {
      setLoading(true);
      setLoadError('');
      setStatusMsg({ type: '', text: '' });
      try {
        const res = await fetch(`${API_BASE}/opportunities/${id}`);
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          throw new Error(data.message || 'Opportunity not found.');
        }
        setJob(data);
      } catch (err) {
        if (!cancelled) setLoadError(err.message || 'Could not load job details.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadJob();
    return () => {
      cancelled = true;
    };
  }, [API_BASE, id]);

  const relatedJobs = useMemo(() => {
    if (!job || !Array.isArray(jobs)) return [];
    const sameCompany = jobs.filter(
      (j) => j._id !== job._id && j.company?.toLowerCase() === job.company?.toLowerCase()
    );
    if (sameCompany.length >= 3) return sameCompany.slice(0, 4);
    const sameDomain = jobs.filter(
      (j) =>
        j._id !== job._id &&
        j.domain === job.domain &&
        !sameCompany.some((c) => c._id === j._id)
    );
    return [...sameCompany, ...sameDomain].slice(0, 4);
  }, [job, jobs]);

  const handleApply = async (e) => {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });

    if (!/^https?:\/\//i.test(resumeLink.trim())) {
      setStatusMsg({
        type: 'error',
        text: 'Resume link must start with http:// or https:// (e.g. Google Drive or GitHub link).',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/applications`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          opportunityId: id,
          applicantName: applicantName.trim(),
          phone: phone.trim(),
          resumeLink: resumeLink.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Could not submit application.');
      }
      setStatusMsg({
        type: 'success',
        text: 'Application submitted successfully! You can track it in Applied Jobs.',
      });
      setPhone('');
      setResumeLink('');
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Submission failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Link to="/" className="text-sm font-medium text-blue-600 hover:text-blue-700">
          ← Back to all jobs
        </Link>

        {loading ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading job details...
          </div>
        ) : loadError || !job ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-white p-10 text-center">
            <p className="text-sm font-medium text-red-700">{loadError || 'Job not found.'}</p>
            <Link
              to="/"
              className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white"
            >
              Browse Jobs
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left Details + Form */}
            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      {job.domain}
                    </span>
                    <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
                      {job.title}
                    </h1>
                    <p className="mt-1 text-base font-medium text-slate-600">{job.company}</p>
                  </div>

                  {job.applicationLink && /^https?:\/\//i.test(job.applicationLink) && (
                    <a
                      href={job.applicationLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                    >
                      Apply on Company Site ↗
                    </a>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5 text-xs font-medium">
                  <span className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-blue-700">
                    {job.location}
                  </span>
                  <span className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-slate-700">
                    {job.experience || 'Fresher'}
                  </span>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-6">
                  <h2 className="text-base font-bold text-slate-900">Job Description</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                    {job.description}
                  </p>
                </div>
              </div>

              {/* Application Box */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <h2 className="text-lg font-bold text-slate-900">Submit Application</h2>

                {!user ? (
                  <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-5">
                    <p className="text-sm text-slate-700">
                      Sign in with a candidate account to apply and track your status.
                    </p>
                    <button
                      type="button"
                      onClick={() => openAuthModal('candidate')}
                      className="mt-3 rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
                    >
                      Login / Sign Up as Candidate
                    </button>
                  </div>
                ) : user.role === 'recruiter' ? (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    You are logged in as a recruiter. Switch to a candidate account to apply for
                    jobs, or open your{' '}
                    <Link to="/dashboard" className="font-semibold underline">
                      Recruiter Dashboard
                    </Link>
                    .
                  </div>
                ) : (
                  <form onSubmit={handleApply} className="mt-4 space-y-4">
                    {statusMsg.text && (
                      <div
                        className={`rounded-xl border px-4 py-3 text-sm ${
                          statusMsg.type === 'error'
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {statusMsg.text}{' '}
                        {statusMsg.type === 'success' && (
                          <Link to="/applications" className="font-semibold underline">
                            View Applied Jobs
                          </Link>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={applicantName}
                          onChange={(e) => setApplicantName(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Email (from your account)
                        </label>
                        <input
                          type="email"
                          readOnly
                          value={user.email}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 9876543210"
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Resume Link (Drive / Portfolio PDF) *
                        </label>
                        <input
                          type="url"
                          required
                          value={resumeLink}
                          onChange={(e) => setResumeLink(e.target.value)}
                          placeholder="https://drive.google.com/..."
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
                    >
                      {submitting ? 'Submitting...' : 'Apply Now'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Right Sidebar: Related Jobs */}
            <aside className="space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                More jobs from {job.company} & similar roles
              </h3>
              {relatedJobs.length === 0 ? (
                <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                  No other related jobs yet.
                </p>
              ) : (
                relatedJobs.map((rel) => (
                  <div
                    key={rel._id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <p className="text-xs font-medium text-emerald-700">{rel.domain}</p>
                    <h4 className="mt-1 font-semibold text-slate-900">{rel.title}</h4>
                    <p className="text-xs text-slate-500">
                      {rel.company} · {rel.location}
                    </p>
                    <Link
                      to={`/apply-job/${rel._id}`}
                      className="mt-3 inline-block rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      View Job
                    </Link>
                  </div>
                ))
              )}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
};

export default Applyjob;