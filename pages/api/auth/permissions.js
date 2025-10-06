// pages/api/auth/permissions.js
import { getConnection } from '../../../lib/db';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Método no permitido' });
  }

  const token = req.cookies.authToken;
  if (!token) {
    return res.status(401).json({ message: 'Token no encontrado' });
  }

  let connection;
  try {
    // Verificar y decodificar el token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { userId, perfilAccesoId } = decoded;

    if (!perfilAccesoId) {
      return res.status(200).json({ permissions: [] });
    }

    connection = await getConnection();
    
    // Obtener permisos del usuario
    const [permisosRows] = await connection.execute(
      `SELECT p.codigo FROM Permisos p 
       JOIN Perfil_Acceso_Permisos pap ON p.id = pap.permiso_id 
       WHERE pap.perfil_acceso_id = ? AND p.estado = TRUE`,
      [perfilAccesoId]
    );
    
    const permissions = permisosRows.map(row => row.codigo);
    
    return res.status(200).json({ permissions });

  } catch (error) {
    console.error('Error obteniendo permisos:', error);
    return res.status(401).json({ message: 'Token inválido' });
  } finally {
    if (connection) await connection.end();
  }
}