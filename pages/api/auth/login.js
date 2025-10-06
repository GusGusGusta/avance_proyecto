// pages/api/auth/login.js
import { getConnection } from '../../../lib/db';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { serialize } from 'cookie';
import { logActivity } from '../../../lib/logger';

const MAX_LOGIN_ATTEMPTS = 4;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Método no permitido' });
  }

  const { correo, pass } = req.body;
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  if (!correo || !pass) {
    await logActivity(null, null, 'LOGIN_FAIL', 'AUTENTICACION', `Intento de login: Campos no proporcionados.`, ipAddress);
    return res.status(400).json({ message: 'Correo y contraseña son obligatorios.' });
  }

  let connection;
  try {
    connection = await getConnection();
    
    // âœ… Se obtiene el nuevo campo 'login_attempts'
    const [rows] = await connection.execute(
      `SELECT u.id, u.password_hash, u.estado, u.login_attempts, p.nombres, p.apellidos, pa.nombre AS perfilAccesoNombre, pa.id AS perfilAccesoId
       FROM usuarios u
       LEFT JOIN perfiles p ON u.id = p.user_id 
       LEFT JOIN perfil_acceso pa ON p.perfil_acceso_id = pa.id
       WHERE u.correo = ?`,
      [correo]
    );

    const user = rows[0];

    if (!user) {
      await logActivity(null, null, 'LOGIN_FAIL', 'AUTENTICACION', `Intento de login fallido: Correo no encontrado (${correo}).`, ipAddress);
      return res.status(401).json({ message: 'Credenciales inválidas.' });
    }

    if (!user.estado) {
      await logActivity(user.id, `${user.nombres} ${user.apellidos}`, 'LOGIN_FAIL', 'AUTENTICACION', `Intento de login: Cuenta inactiva/bloqueada.`, ipAddress);
      return res.status(403).json({ message: 'Tu cuenta está inactiva o ha sido bloqueada. Por favor, contacta a soporte.' });
    }

    const passwordMatch = await bcrypt.compare(pass, user.password_hash);

    // âœ… NUEVA LÃ“GICA DE MANEJO DE INTENTOS FALLIDOS
    if (!passwordMatch) {
      const newAttempts = user.login_attempts + 1;

      if (newAttempts >= MAX_LOGIN_ATTEMPTS) {
        // Bloquear la cuenta al alcanzar el máximo de intentos
        await connection.execute('UPDATE Usuarios SET estado = FALSE, login_attempts = ? WHERE id = ?', [newAttempts, user.id]);
        await logActivity(user.id, `${user.nombres} ${user.apellidos}`, 'ACCOUNT_LOCKED', 'SEGURIDAD', `Cuenta bloqueada por ${newAttempts} intentos fallidos.`, ipAddress);
        return res.status(403).json({ message: 'Cuenta bloqueada por demasiados intentos fallidos. Contacta a soporte.' });
      } else {
        // Incrementar el contador de intentos
        await connection.execute('UPDATE Usuarios SET login_attempts = ? WHERE id = ?', [newAttempts, user.id]);
        const attemptsLeft = MAX_LOGIN_ATTEMPTS - newAttempts;
        await logActivity(user.id, `${user.nombres} ${user.apellidos}`, 'LOGIN_FAIL', 'AUTENTICACION', `Contraseña incorrecta. Intento ${newAttempts}/${MAX_LOGIN_ATTEMPTS}.`, ipAddress);
        return res.status(401).json({ message: `Contraseña incorrecta. Te queda${attemptsLeft > 1 ? 'n' : ''} ${attemptsLeft} intento${attemptsLeft > 1 ? 's' : ''}.` });
      }
    }

    // Si el login es exitoso, reseteamos los intentos
    if (user.login_attempts > 0) {
      await connection.execute('UPDATE Usuarios SET login_attempts = 0 WHERE id = ?', [user.id]);
    }

    // --- Generación del Token y Cookie (sin permisos para reducir tamaño) ---
    const userName = (user.nombres && user.apellidos) ? `${user.nombres} ${user.apellidos}` : user.correo;
    const userRole = user.perfilAccesoNombre || 'N/A';

    // Token ligero sin permisos para evitar exceder límite de cookie
    const token = jwt.sign(
      { userId: user.id, userName, userRole, perfilAccesoId: user.perfilAccesoId }, 
      process.env.JWT_SECRET, 
      { expiresIn: '1h' } 
    );
    const cookie = serialize('authToken', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 3600, path: '/' });
    res.setHeader('Set-Cookie', cookie);

    await logActivity(user.id, userName, 'LOGIN_SUCCESS', 'AUTENTICACION', `Inicio de sesión exitoso.`, ipAddress);
    return res.status(200).json({ message: 'Inicio de sesión exitoso.', redirectUrl: '/dashboard' });

  } catch (error) {
    console.error('Error en el login:', error);
    await logActivity(null, null, 'API_ERROR', 'AUTENTICACION', `Error interno del servidor durante el login.`, ipAddress);
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}



