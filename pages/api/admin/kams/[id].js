// pages/api/admin/kams/[id].js
import { getConnection } from '../../../../lib/db'; // Asegúrate de que la ruta a db.js sea correcta
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt to get user info

export default async function handler(req, res) {
  const { id } = req.query; // Obtener el ID de la URL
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
      // Obtener un KAM por ID
      const [rows] = await connection.execute('SELECT id, nombre, equipo, correo, numero, estado FROM KAM WHERE id = ?', [id]);
      if (rows.length === 0) {
        return res.status(404).json({ message: 'KAM no encontrado.' });
      }
      return res.status(200).json(rows[0]);
    } else if (req.method === 'PUT') {
      // Este método PUT seguirá siendo para ACTUALIZAR un KAM (incluyendo su estado activo/inactivo si se edita).
      const { nombre, equipo, correo, numero, estado } = req.body;
      if (!nombre) {
        return res.status(400).json({ message: 'El nombre del KAM es obligatorio.' });
      }
      // Actualizar KAM, incluyendo 'equipo'
      const [result] = await connection.execute(
        'UPDATE KAM SET nombre = ?, equipo = ?, correo = ?, numero = ?, estado = ? WHERE id = ?',
        [nombre, equipo || null, correo || null, numero || null, estado, id]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'KAM no encontrado para actualizar.' });
      }
      // Log activity for update
      await logActivity(
        actingUserId,
        actingUserName,
        'UPDATE',
        'KAMS',
        `KAM con ID ${id} (${nombre}) actualizado. Nuevo estado: ${estado ? 'Activo' : 'Inactivo'}.`,
        ipAddress
      );
      return res.status(200).json({ message: 'KAM actualizado exitosamente.' });
    } else if (req.method === 'DELETE') {
      // CAMBIO IMPORTANTE: Ahora este DELETE eliminará el registro permanentemente.
      const [result] = await connection.execute('DELETE FROM KAM WHERE id = ?', [id]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'KAM no encontrado para eliminar.' });
      }
      // Log activity for hard delete
      await logActivity(
        actingUserId,
        actingUserName,
        'DELETE',
        'KAMS',
        `KAM con ID ${id} eliminado permanentemente.`,
        ipAddress
      );
      return res.status(200).json({ message: 'KAM eliminado permanentemente.' });
    } else {
      return res.status(405).json({ message: 'Método no permitido.' });
    }
  } catch (error) {
    console.error('Error en la API de KAMs por ID:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      let errorMessage = 'Ya existe un KAM con este nombre o correo.';
      if (error.message.includes('nombre')) {
        errorMessage = 'El nombre del KAM ya existe.';
      } else if (error.message.includes('correo')) {
        errorMessage = 'El correo del KAM ya existe.';
      } else if (error.message.includes('equipo')) {
        errorMessage = 'Ya existe un KAM con este equipo asignado.';
      }
      return res.status(409).json({ message: errorMessage });
    }
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}
