// pages/api/admin/cargos/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt to get user info

export default async function handler(req, res) {
  let connection;
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  let actingUserId = null;
  let actingUserName = null;

  // Get user info from token for logging
  const authToken = req.cookies.authToken;
  if (authToken) {
    try {
      const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
      actingUserId = decoded.userId;
      actingUserName = decoded.userName || null;
    } catch (error) {
      console.warn('Invalid token for logging:', error);
    }
  }

  try {
    connection = await getConnection();
    if (req.method === 'GET') {
      // âœ… CONSULTA MEJORADA: Ahora cuenta los perfiles asignados y obtiene las observaciones
      const [rows] = await connection.execute(`
        SELECT 
          c.id, 
          c.nombre, 
          c.observaciones, 
          c.estado, 
          COUNT(p.id) as user_count
        FROM Cargos c
        LEFT JOIN Perfiles p ON c.id = p.cargo_ID
        GROUP BY c.id, c.nombre, c.observaciones, c.estado
        ORDER BY c.nombre
      `);
      return res.status(200).json(rows);
    } else if (req.method === 'POST') {
      // Se añade 'observaciones'
      const { nombre, observaciones, estado = true } = req.body;
      if (!nombre) {
        return res.status(400).json({ message: 'El nombre del cargo es obligatorio.' });
      }
      const [result] = await connection.execute(
        'INSERT INTO Cargos (nombre, observaciones, estado) VALUES (?, ?, ?)',
        [nombre, observaciones || null, estado]
      );
      // Log activity for creation
      await logActivity(
        actingUserId,
        actingUserName,
        'CREATE',
        'CARGOS',
        `Nuevo cargo con ID ${result.insertId} (${nombre}) creado.`,
        ipAddress
      );
      return res.status(201).json({ message: 'Cargo creado exitosamente.', id: result.insertId });
    } else {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ message: 'Método no permitido.' });
    }
  } catch (error) {
    console.error('Error en la API de Cargos:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'El nombre del cargo ya existe.' });
    }
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}



