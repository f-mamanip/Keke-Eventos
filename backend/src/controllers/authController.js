import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { supabase } from '../config/supabase.js';
import { HttpError, asyncHandler, unwrap } from '../middlewares/errorHandler.js';

const DUMMY_HASH = bcrypt.hashSync('keke-eventos-contrasena-ficticia', 10);

const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role });

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (
    typeof email !== 'string' || typeof password !== 'string' ||
    !email.trim() || !password || email.length > 120 || password.length > 128
  ) {
    throw new HttpError(400, 'Escribe tu correo y tu contraseña.');
  }

  const user = unwrap(
    await supabase
      .from('users')
      .select('id, name, email, role, password_hash')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle()
  );

  const valid = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
  if (!user || !valid) throw new HttpError(401, 'Correo o contraseña incorrectos.');
  if (user.role !== 'admin') throw new HttpError(403, 'Esta cuenta no tiene permisos de administrador.');

  const token = jwt.sign(
    { sub: String(user.id), role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );

  res.json({ token, user: publicUser(user) });
});

export const me = asyncHandler(async (req, res) => {
  const user = unwrap(
    await supabase
      .from('users')
      .select('id, name, email, role')
      .eq('id', req.admin.id)
      .maybeSingle()
  );
  if (!user || user.role !== 'admin') {
    throw new HttpError(401, 'Tu sesión ya no es válida. Inicia sesión de nuevo.');
  }
  res.json({ user: publicUser(user) });
});
