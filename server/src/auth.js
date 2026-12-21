import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from './db.js';

export const auth = Router();

const session = (u) => ({
  token: jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' }),
  user: { id: u.id, email: u.email, name: u.name, role: u.role },
});

auth.post('/signup', async (req, res) => {
  const { email, password, name } = req.body ?? {};
  if (typeof email !== 'string' || !email.includes('@') || typeof name !== 'string' || !name.trim()
      || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Valid email, name and password (6+ characters) are required' });
  }
  const { rows } = await db.query(
    `INSERT INTO users (email, name, password_hash) VALUES ($1,$2,$3)
     ON CONFLICT (email) DO NOTHING RETURNING *`,
    [email.trim().toLowerCase(), name.trim(), await bcrypt.hash(password, 10)]
  );
  if (!rows[0]) return res.status(409).json({ error: 'Email already registered' });
  res.status(201).json(session(rows[0]));
});

auth.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  const { rows } = await db.query('SELECT * FROM users WHERE email=$1',
    [String(email ?? '').trim().toLowerCase()]);
  if (!rows[0] || !(await bcrypt.compare(String(password ?? ''), rows[0].password_hash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json(session(rows[0]));
});

export function requireAuth(req, res, next) {
  try {
    const token = (req.headers.authorization ?? '').replace('Bearer ', '');
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Please log in' });
  }
  next();
}

export const requireRole = (role) => (req, res, next) =>
  req.user.role === role ? next() : res.status(403).json({ error: 'Not allowed' });