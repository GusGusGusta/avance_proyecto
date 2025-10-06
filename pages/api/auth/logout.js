// pages/api/auth/logout.js
// Ruta de API para cerrar la sesión de usuarios.

import { serialize } from 'cookie'; // Importa 'cookie' para serializar la cookie de autenticación
import { logActivity } from '../../../lib/logger'; // Importa la función de log
import jwt from 'jsonwebtoken'; // Necesario para decodificar el token y obtener el userId y userName para el log

export default async function handler(req, res) {
  // Solo permite solicitudes POST para el logout
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  let userId = null;
  let userName = null;

  // Intenta obtener el userId y userName del token para el log, si existe
  const authToken = req.cookies.authToken;
  if (authToken) {
    try {
      const decoded = jwt.decode(authToken); // Decodifica sin verificar para solo obtener el payload
      if (decoded && decoded.userId) {
        userId = decoded.userId;
        userName = decoded.userName || null; // Obtener userName del token
      }
    } catch (error) {
      console.warn('No se pudo decodificar el token para el log de logout:', error);
    }
  }

  // Borrar la cookie de autenticación
  const cookie = serialize('authToken', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: -1, // Expira inmediatamente
    path: '/',
  });

  res.setHeader('Set-Cookie', cookie); // Establece la cookie vacía en la respuesta
  await logActivity(userId, userName, 'LOGOUT_SUCCESS', 'AUTENTICACION', `Sesión cerrada exitosamente para usuario ID ${userId || 'N/A'}.`, ipAddress);
  return res.status(200).json({ message: 'Sesión cerrada exitosamente.' });
}




