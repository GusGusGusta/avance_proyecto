// pages/api/catalogos/kam.js
// Esta ruta de API obtiene el catálogo de KAMs.

import { getConnection } from '../../../lib/db'; // Asegúrate de que esta ruta sea correcta
import { logActivity } from '../../../lib/logger'; // Importa la función de log

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  let connection;
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  try {
    connection = await getConnection();
    // Se incluye el ID 99999 para "No aplica" si existe en la tabla KAM
    const [rows] = await connection.execute('SELECT id, nombre FROM KAM WHERE estado = TRUE OR id = 99999 ORDER BY nombre');
    // Se ha eliminado la llamada a logActivity para VIEW_CATALOG
    // await logActivity(null, 'VIEW_CATALOG', 'KAM', 'catálogo de KAMs obtenido.', ipAddress);
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener KAMs:', error);
    await logActivity(null, 'API_ERROR', 'KAM', `Error al obtener KAMs. Error: ${error.message}`, ipAddress);
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}



