// pages/api/catalogos/grupo_digi.js
// Esta ruta de API obtiene el catálogo de grupos Digi.

import { getConnection } from '../../../lib/db';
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
    // Se incluye el ID 99999 para "No aplica" si existe en la tabla Grupo_Digi
    const [rows] = await connection.execute('SELECT id, nombre FROM Grupo_Digi WHERE estado = TRUE OR id = 99999 ORDER BY nombre');
    // No se registra 'VIEW_CATALOG' como acción de usuario que modifique datos, según la aclaración del usuario.
    // Se ha eliminado la llamada a logActivity para VIEW_CATALOG
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener grupo_digi:', error);
    await logActivity(null, null, 'API_ERROR', 'GRUPO_DIGI', `Error al obtener grupo Digi. Error: ${error.message}`, ipAddress);
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}





