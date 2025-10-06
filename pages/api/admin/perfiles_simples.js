// pages/api/admin/perfiles_simples.js
import { getConnection } from '../../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Método no permitido.' });
  }
  let connection;
  try {
    connection = await getConnection();
    // Modificado: Incluir cargo_id y perfil_acceso_id en la consulta
    const [rows] = await connection.execute('SELECT id, nombres, apellidos, cargo_id, perfil_acceso_id FROM perfiles WHERE estado = TRUE ORDER BY nombres, apellidos');
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener perfiles simples:', error);
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}



