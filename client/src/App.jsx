import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Briefcase, Building2, Search, MapPin, UserRound, Lock, LogOut, Plus, Trash2, Send, LayoutDashboard } from 'lucide-react';

const API = 'http://localhost:5000/api';

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('hirehub_user') || 'null'));
  const [token, setToken] = useState(() => localStorage.getItem('hirehub_token') || '');
  const [jobs, setJobs] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [role, setRole] = useState('candidate');
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState('');
  const [message, setMessage] = useState('');

  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  async function loadJobs() {
    const res = await axios.get(`${API}/jobs`, { params: { search, location, type } });
    setJobs(res.data);
  }

  async function loadDashboard() {
    if (!token) return;
    const res = await axios.get(`${API}/dashboard`, { headers });
    setDashboard(res.data);
  }

  useEffect(() => { loadJobs(); }, []);
  useEffect(() => { if (token) loadDashboard(); }, [token]);

  function saveSession(data) {
    setUser(data.user);
    setToken(data.token);
    localStorage.setItem('hirehub_user', JSON.stringify(data.user));
    localStorage.setItem('hirehub_token', data.token);
  }

  function logout() {
    setUser(null); setToken(''); setDashboard(null);
    localStorage.removeItem('hirehub_user'); localStorage.removeItem('hirehub_token');
  }

  async function handleAuth(e) {
    e.preventDefault();
    setMessage('');
    const form = new FormData(e.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const url = authMode === 'login' ? `${API}/auth/login` : `${API}/auth/register`;
      if (authMode === 'register') payload.role = role;
      const res = await axios.post(url, payload);
      saveSession(res.data);
      setMessage('Login successful');
      e.currentTarget.reset();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Something went wrong');
    }
  }

  async function postJob(e) {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.currentTarget).entries());
    payload.skills = payload.skills.split(',').map(s => s.trim()).filter(Boolean);
    try {
      await axios.post(`${API}/jobs`, payload, { headers });
      e.currentTarget.reset();
      await loadJobs(); await loadDashboard();
      setMessage('Job posted successfully');
    } catch (err) { setMessage(err.response?.data?.message || 'Could not post job'); }
  }

  async function applyJob(jobId) {
    if (!user) return setMessage('Login as candidate to apply');
    if (user.role !== 'candidate') return setMessage('Recruiters cannot apply to jobs');
    const resumeLink = prompt('Paste your resume/portfolio link:') || '';
    const coverNote = prompt('Short cover note:') || '';
    try {
      await axios.post(`${API}/applications`, { jobId, resumeLink, coverNote }, { headers });
      await loadDashboard();
      setMessage('Application submitted successfully');
    } catch (err) { setMessage(err.response?.data?.message || 'Could not apply'); }
  }

  async function deleteJob(id) {
    try {
      await axios.delete(`${API}/jobs/${id}`, { headers });
      await loadJobs(); await loadDashboard();
      setMessage('Job deleted');
    } catch (err) { setMessage(err.response?.data?.message || 'Could not delete'); }
  }

  return <div className="min-h-screen bg-slate-950 text-white">
    <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
        <div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-500"><Briefcase /></div><div><h1 className="text-2xl font-extrabold">Hire<span className="text-sky-400">Hub</span></h1><p className="text-xs text-slate-400">MERN-style job portal</p></div></div>
        {user ? <div className="flex items-center gap-3"><span className="hidden text-sm text-slate-300 sm:block">{user.name} • {user.role}</span><button onClick={logout} className="rounded-xl bg-white/10 px-4 py-2 font-bold hover:bg-white/15"><LogOut className="inline" size={16}/> Logout</button></div> : <a href="#auth" className="rounded-xl bg-sky-500 px-5 py-2 font-bold">Login</a>}
      </div>
    </header>

    <main className="mx-auto max-w-7xl px-5 py-10">
      <section className="grid gap-8 py-12 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <div><p className="mb-4 inline-flex rounded-full border border-sky-400/20 bg-sky-400/10 px-4 py-2 text-sm text-sky-300">Find jobs • Post jobs • Track applications</p><h2 className="text-5xl font-extrabold leading-tight tracking-tight md:text-7xl">A full-stack job portal for <span className="bg-gradient-to-r from-sky-400 to-fuchsia-400 bg-clip-text text-transparent">candidates and recruiters</span></h2><p className="mt-5 max-w-2xl text-lg text-slate-300">HireHub demonstrates authentication, role-based access, job posting, job search, applications, dashboards, REST APIs, and deployment-ready architecture.</p></div>
        <div id="auth" className="rounded-[2rem] border border-white/10 bg-white/10 p-6 shadow-2xl backdrop-blur-xl">
          <div className="mb-5 flex gap-3"><button onClick={()=>setAuthMode('login')} className={`flex-1 rounded-xl px-4 py-2 font-bold ${authMode==='login'?'bg-sky-500':'bg-white/10'}`}>Login</button><button onClick={()=>setAuthMode('register')} className={`flex-1 rounded-xl px-4 py-2 font-bold ${authMode==='register'?'bg-sky-500':'bg-white/10'}`}>Register</button></div>
          {authMode==='register' && <div className="mb-4 grid grid-cols-2 gap-3"><button onClick={()=>setRole('candidate')} className={`rounded-xl px-3 py-2 font-bold ${role==='candidate'?'bg-emerald-500':'bg-white/10'}`}>Candidate</button><button onClick={()=>setRole('recruiter')} className={`rounded-xl px-3 py-2 font-bold ${role==='recruiter'?'bg-fuchsia-500':'bg-white/10'}`}>Recruiter</button></div>}
          <form onSubmit={handleAuth} className="space-y-3">
            {authMode==='register' && <Input icon={<UserRound/>} name="name" placeholder="Full name" />}
            <Input icon={<UserRound/>} name="email" placeholder="Email" type="email" />
            <Input icon={<Lock/>} name="password" placeholder="Password" type="password" />
            <button className="w-full rounded-xl bg-white px-4 py-3 font-extrabold text-slate-950">{authMode==='login'?'Login':'Create Account'}</button>
          </form>
          {message && <p className="mt-4 rounded-xl bg-slate-900 p-3 text-sm text-sky-300">{message}</p>}
        </div>
      </section>

      <section className="py-8">
        <div className="mb-6 flex flex-col gap-3 lg:flex-row">
          <div className="flex flex-1 items-center gap-3 rounded-2xl border border-white/10 bg-white/10 px-4 py-3"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search title, company or skill" className="w-full bg-transparent outline-none"/></div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/10 px-4 py-3"><MapPin size={18}/><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="Location" className="bg-transparent outline-none"/></div>
          <select value={type} onChange={e=>setType(e.target.value)} className="rounded-2xl border border-white/10 bg-slate-900 px-4 py-3"><option value="">All Types</option><option>Internship</option><option>Full Time</option><option>Remote</option></select>
          <button onClick={loadJobs} className="rounded-2xl bg-sky-500 px-6 py-3 font-extrabold">Search</button>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          {jobs.map(job => <article key={job.id} className="rounded-[1.5rem] border border-white/10 bg-white/10 p-5 shadow-xl backdrop-blur-xl"><div className="mb-3 flex items-start justify-between gap-4"><div><h3 className="text-xl font-extrabold">{job.title}</h3><p className="mt-1 flex items-center gap-2 text-slate-300"><Building2 size={16}/> {job.company}</p></div><span className="rounded-full bg-emerald-500/10 px-3 py-1 text-sm font-bold text-emerald-300">{job.type}</span></div><p className="text-sm text-slate-400">{job.description}</p><div className="mt-4 flex flex-wrap gap-2">{job.skills.map(s=><span key={s} className="rounded-full bg-sky-500/10 px-3 py-1 text-xs font-bold text-sky-300">{s}</span>)}</div><div className="mt-5 flex items-center justify-between text-sm text-slate-300"><span>{job.location}</span><span>{job.salary}</span></div><button onClick={()=>applyJob(job.id)} className="mt-5 w-full rounded-xl bg-white px-4 py-3 font-extrabold text-slate-950"><Send className="inline" size={16}/> Apply Now</button></article>)}
        </div>
      </section>

      {user?.role === 'recruiter' && <section className="py-8"><h2 className="mb-4 flex items-center gap-2 text-3xl font-extrabold"><Plus/> Post a Job</h2><form onSubmit={postJob} className="grid gap-3 rounded-[1.5rem] border border-white/10 bg-white/10 p-5 md:grid-cols-2"><input name="title" placeholder="Job title" className="rounded-xl bg-slate-900 p-3 outline-none"/><input name="company" placeholder="Company" className="rounded-xl bg-slate-900 p-3 outline-none"/><input name="location" placeholder="Location" className="rounded-xl bg-slate-900 p-3 outline-none"/><select name="type" className="rounded-xl bg-slate-900 p-3 outline-none"><option>Internship</option><option>Full Time</option><option>Remote</option></select><input name="salary" placeholder="Salary" className="rounded-xl bg-slate-900 p-3 outline-none"/><input name="skills" placeholder="Skills comma separated" className="rounded-xl bg-slate-900 p-3 outline-none"/><textarea name="description" placeholder="Job description" className="rounded-xl bg-slate-900 p-3 outline-none md:col-span-2"/><button className="rounded-xl bg-sky-500 p-3 font-extrabold md:col-span-2">Post Job</button></form></section>}

      {user && <section className="py-8"><h2 className="mb-4 flex items-center gap-2 text-3xl font-extrabold"><LayoutDashboard/> Dashboard</h2><div className="rounded-[1.5rem] border border-white/10 bg-white/10 p-5">{user.role==='recruiter' ? <div><h3 className="mb-3 text-xl font-bold">Your Posted Jobs</h3>{dashboard?.jobs?.length ? dashboard.jobs.map(j=><div key={j.id} className="mb-3 flex items-center justify-between rounded-xl bg-slate-900 p-4"><span>{j.title}</span><button onClick={()=>deleteJob(j.id)} className="text-rose-400"><Trash2/></button></div>) : <p className="text-slate-400">No jobs posted yet.</p>}<h3 className="mb-3 mt-6 text-xl font-bold">Applications Received</h3>{dashboard?.applications?.length ? dashboard.applications.map(a=><div key={a.id} className="mb-3 rounded-xl bg-slate-900 p-4"><b>{a.candidateName}</b> applied for <b>{a.job?.title}</b><p className="text-sm text-slate-400">{a.coverNote}</p></div>) : <p className="text-slate-400">No applications yet.</p>}</div> : <div><h3 className="mb-3 text-xl font-bold">Your Applications</h3>{dashboard?.applications?.length ? dashboard.applications.map(a=><div key={a.id} className="mb-3 rounded-xl bg-slate-900 p-4"><b>{a.job?.title}</b> at {a.job?.company}<p className="text-sm text-emerald-300">Status: {a.status}</p></div>) : <p className="text-slate-400">No applications yet.</p>}</div>}</div></section>}
    </main>
  </div>
}

function Input({ icon, ...props }) {
  return <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-300">{React.cloneElement(icon, { size: 18 })}<input {...props} className="w-full bg-transparent outline-none placeholder:text-slate-500" required /></div>
}
