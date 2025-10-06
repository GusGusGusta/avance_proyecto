// pages/api/catalogos/equipo_ce.js
// Esta ruta de API obtiene el catálogo de equipos CE.

import { getConnection } from '../../../lib/db';
import { logActivity } from '../../../lib/logger'; 

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  let connection;
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  try {
    connection = await getConnection();
    
    // âœ… CONSULTA CORREGIDA: Ahora selecciona todos los campos necesarios para el filtro.
    const [rows] = await connection.execute(
      'SELECT id, nombre, rut, tipo FROM Equipo_CE WHERE estado = TRUE ORDER BY nombre'
    );
    // Se ha eliminado la llamada a logActivity para VIEW_CATALOG
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener equipo_ce:', error);
    await logActivity(null, null, 'API_ERROR', 'EQUIPO_CE', `Error al obtener equipo CE. Error: ${error.message}`, ipAddress);
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}




