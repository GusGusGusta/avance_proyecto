// pages/api/admin/logs/[userId].js
// Esta ruta de API obtiene el historial de actividades para un usuario específico,
// con la opción de filtrar por rango de fechas.

import { getConnection } from '@/lib/db'; // Ajusta la ruta si es necesario
import { logActivity } from '@/lib/logger'; // Importa la función de log
import jwt from 'jsonwebtoken'; // Para obtener el userId y userName del admin logueado

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  const { userId } = req.query; // Obtiene el ID del usuario del que se quiere el historial
  const { startDate, endDate } = req.query; // Obtiene los parámetros de fecha de la query
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  let actingUserId = null;
  let actingUserName = null;

  // Obtener userId y userName del token del admin si está logueado
  const authToken = req.cookies.authToken;
  if (authToken) {
    try {
      const decoded = jwt.decode(authToken);
      if (decoded && decoded.userId) {
        actingUserId = decoded.userId;
        actingUserName = decoded.userName || null;
      }
    } catch (error) {
      console.warn('No se pudo decodificar el token de autenticación para el log:', error);
    }
  }

  let connection;
  try {
    connection = await getConnection();

    // Asegúrate de que user_name se selecciona aquí
    let query = `SELECT id, user_id, user_name, timestamp, action_type, module, description, ip_address
                 FROM RegistroActividades
                 WHERE user_id = ?`;
    const params = [userId];

    if (startDate) {
      query += ` AND timestamp >= ?`;
      params.push(startDate);
    }
    if (endDate) {
      query += ` AND timestamp <= ?`;
      params.push(endDate + ' 23:59:59'); // Asegura que endDate incluya todo el día
    }

    query += ` ORDER BY timestamp DESC`; // Ordenar por fecha descendente

    const [rows] = await connection.execute(query, params);

    return res.status(200).json(rows);

  } catch (error) {
    console.error('Error al obtener el historial de actividades del usuario:', error);
    await logActivity(actingUserId, actingUserName, 'API_ERROR', 'AUDITORIA', `Error al obtener historial de actividades del usuario ID ${userId} por ${actingUserName || 'N/A'}. Error: ${error.message}`, ipAddress);
    return res.status(500).json({ message: 'Error interno del servidor al obtener historial de actividades.' });
  } finally {
    if (connection) {
      connection.end();
    }
  }
}
