// pages/api/catalogos/user_andes.js
// Esta ruta de API obtiene el catálogo de usuarios Andes.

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
    // Se incluye el ID 99999 para "No aplica" si existe en la tabla User_Andes
    // Corregido: Seleccionamos 'nombre' ya que 'nombre_configuracion' no existe en la tabla User_Andes
    const [rows] = await connection.execute('SELECT id, nombre FROM User_Andes WHERE estado = TRUE OR id = 99999 ORDER BY nombre');
    // Se ha eliminado la llamada a logActivity para VIEW_CATALOG
    // await logActivity(null, 'VIEW_CATALOG', 'USER_ANDES', 'catálogo de usuarios Andes obtenido.', ipAddress);
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener user_andes:', error);
    await logActivity(null, 'API_ERROR', 'USER_ANDES', `Error al obtener usuarios Andes. Error: ${error.message}`, ipAddress);
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}




