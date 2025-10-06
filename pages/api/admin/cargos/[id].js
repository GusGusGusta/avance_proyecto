// pages/api/admin/cargos/[id].js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt to get user info

export default async function handler(req, res) {
  const { id } = req.query;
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
      const [rows] = await connection.execute('SELECT * FROM Cargos WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ message: 'Cargo no encontrado.' });
      return res.status(200).json(rows[0]);
    } else if (req.method === 'PUT') {
      const { nombre, observaciones, estado } = req.body;
      if (!nombre) {
        return res.status(400).json({ message: 'El nombre del cargo es obligatorio.' });
      }
      const [result] = await connection.execute(
        'UPDATE Cargos SET nombre = ?, observaciones = ?, estado = ? WHERE id = ?',
        [nombre, observaciones || null, estado, id]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'Cargo no encontrado para actualizar.' });
      }
      // Log activity for update
      await logActivity(
        actingUserId,
        actingUserName,
        'UPDATE',
        'CARGOS',
        `Cargo con ID ${id} (${nombre}) actualizado. Nuevo estado: ${estado ? 'Activo' : 'Inactivo'}.`,
        ipAddress
      );
      return res.status(200).json({ message: 'Cargo actualizado exitosamente.' });
    } else if (req.method === 'DELETE') {
        // MODIFICACIÓN: En lugar de DELETE, actualizamos el estado a FALSE
        const [result] = await connection.execute('UPDATE Cargos SET estado = FALSE WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Cargo no encontrado para desactivar.' });
        }
        // Log activity for deactivation
        await logActivity(
            actingUserId,
            actingUserName,
            'DEACTIVATE',
            'CARGOS',
            `Cargo con ID ${id} desactivado.`,
            ipAddress
        );
        return res.status(200).json({ message: 'Cargo desactivado exitosamente.' }); // Mensaje actualizado
    } else {
        res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
        return res.status(405).json({ message: 'Método no permitido.' });
    }
  } catch (error) {
    console.error('Error en la API de Cargos por ID:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'El nombre del cargo ya existe.' });
    }
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}
