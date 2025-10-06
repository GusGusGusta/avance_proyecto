// lib/auth.js
import jwt from 'jsonwebtoken';

export function verifyToken(token) {
  try {
    if (!token) {
      throw new Error('Token no proporcionado');
    }
    
    // Remover 'Bearer ' si está presente
    const cleanToken = token.replace('Bearer ', '');
    
    const decoded = jwt.verify(cleanToken, process.env.JWT_SECRET || 'your-secret-key');
    return decoded;
  } catch {
    throw new Error('Token inválido');
  }
}

export function generateToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET || 'your-secret-key', {
    expiresIn: '24h'
  });
}