import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { nanoid } from 'nanoid';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'hirehub_secret_key_change_later';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'data', 'db.json');

app.use(cors());
app.use(express.json());

async function readDB() {
  const raw = await fs.readFile(dbPath, 'utf-8');
  return JSON.parse(raw);
}

async function writeDB(data) {
  await fs.writeFile(dbPath, JSON.stringify(data, null, 2));
}

function createToken(user) {
  return jwt.sign({ id: user.id, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
}

function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ message: 'Authorization token missing' });
  const token = header.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

app.get('/', (req, res) => {
  res.json({ message: 'HireHub API is running' });
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password || !role) return res.status(400).json({ message: 'All fields are required' });
  const db = await readDB();
  const exists = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (exists) return res.status(409).json({ message: 'User already exists' });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = { id: nanoid(), name, email, passwordHash, role, createdAt: new Date().toISOString() };
  db.users.push(user);
  await writeDB(db);
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  res.status(201).json({ user: safeUser, token: createToken(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const db = await readDB();
  const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  res.json({ user: safeUser, token: createToken(user) });
});

app.get('/api/jobs', async (req, res) => {
  const { search = '', location = '', type = '' } = req.query;
  const db = await readDB();
  const filtered = db.jobs.filter((job) => {
    const q = search.toLowerCase();
    const matchesSearch = job.title.toLowerCase().includes(q) || job.company.toLowerCase().includes(q) || job.skills.join(' ').toLowerCase().includes(q);
    const matchesLocation = !location || job.location.toLowerCase().includes(location.toLowerCase());
    const matchesType = !type || job.type === type;
    return matchesSearch && matchesLocation && matchesType;
  });
  res.json(filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

app.post('/api/jobs', auth, async (req, res) => {
  if (req.user.role !== 'recruiter') return res.status(403).json({ message: 'Only recruiters can post jobs' });
  const { title, company, location, type, salary, skills, description } = req.body;
  if (!title || !company || !location || !type || !description) return res.status(400).json({ message: 'Required fields missing' });
  const db = await readDB();
  const job = {
    id: nanoid(),
    title,
    company,
    location,
    type,
    salary: salary || 'Not disclosed',
    skills: Array.isArray(skills) ? skills : String(skills || '').split(',').map((s) => s.trim()).filter(Boolean),
    description,
    recruiterId: req.user.id,
    createdAt: new Date().toISOString()
  };
  db.jobs.push(job);
  await writeDB(db);
  res.status(201).json(job);
});

app.delete('/api/jobs/:id', auth, async (req, res) => {
  const db = await readDB();
  const job = db.jobs.find((j) => j.id === req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  if (req.user.role !== 'recruiter' || job.recruiterId !== req.user.id) return res.status(403).json({ message: 'Not allowed' });
  db.jobs = db.jobs.filter((j) => j.id !== req.params.id);
  db.applications = db.applications.filter((a) => a.jobId !== req.params.id);
  await writeDB(db);
  res.json({ message: 'Job deleted' });
});

app.post('/api/applications', auth, async (req, res) => {
  if (req.user.role !== 'candidate') return res.status(403).json({ message: 'Only candidates can apply' });
  const { jobId, resumeLink, coverNote } = req.body;
  const db = await readDB();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  const already = db.applications.find((a) => a.jobId === jobId && a.candidateId === req.user.id);
  if (already) return res.status(409).json({ message: 'Already applied' });
  const application = { id: nanoid(), jobId, candidateId: req.user.id, candidateName: req.user.name, resumeLink: resumeLink || '', coverNote: coverNote || '', status: 'Applied', createdAt: new Date().toISOString() };
  db.applications.push(application);
  await writeDB(db);
  res.status(201).json(application);
});

app.get('/api/dashboard', auth, async (req, res) => {
  const db = await readDB();
  if (req.user.role === 'recruiter') {
    const jobs = db.jobs.filter((j) => j.recruiterId === req.user.id);
    const jobIds = jobs.map((j) => j.id);
    const applications = db.applications.filter((a) => jobIds.includes(a.jobId)).map((a) => ({ ...a, job: db.jobs.find((j) => j.id === a.jobId) }));
    return res.json({ role: 'recruiter', jobs, applications });
  }
  const applications = db.applications.filter((a) => a.candidateId === req.user.id).map((a) => ({ ...a, job: db.jobs.find((j) => j.id === a.jobId) }));
  res.json({ role: 'candidate', applications });
});

app.listen(PORT, () => console.log(`HireHub API running on http://localhost:${PORT}`));
