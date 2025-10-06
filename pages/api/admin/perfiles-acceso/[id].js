// pages/api/admin/perfiles-acceso/[id].js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt

export default async function handler(req, res) {
  const { id } = req.query;
  let connection;
  const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  let user_id = null;
  let user_name = null;
  const token = req.cookies.authToken; // Assuming token is in cookies
  if (token) {
      try {
          const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
          user_id = decodedToken.userId;
          user_name = decodedToken.userName;
      } catch (error) {
          console.error("Error al decodificar token para registro de actividad:", error.message);
      }
  }

  try {
    connection = await getConnection();
    if (req.method === 'GET') {
      const [rows] = await connection.execute('SELECT id, nombre, descripcion, estado, created_at, updated_at FROM Perfil_Acceso WHERE id = ?', [id]);
      if (rows.length === 0) {
        return res.status(404).json({ message: 'Perfil de Acceso no encontrado.' });
      }
      return res.status(200).json(rows[0]);
    } else if (req.method === 'PUT') {
      const { nombre, estado, descripcion } = req.body;
      if (!nombre) {
        return res.status(400).json({ message: 'El nombre del perfil es obligatorio.' });
      }

      const [result] = await connection.execute(
        'UPDATE Perfil_Acceso SET nombre = ?, estado = ?, descripcion = ? WHERE id = ?',
        [nombre, estado, descripcion, id]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'Perfil de Acceso no encontrado para actualizar.' });
      }
      // Log activity for update
      await logActivity(
          user_id,
          user_name,
          'UPDATE',
          'PERFILES_ACCESO',
          `Perfil de acceso con ID ${id} actualizado. Estado: ${estado ? 'Activo' : 'Inactivo'}.`,
          ip_address
      );
      return res.status(200).json({ message: 'Perfil de Acceso actualizado exitosamente.' });
    } else if (req.method === 'DELETE') {
      // MODIFICACIÓN: En lugar de DELETE, actualizamos el estado a FALSE
      const [result] = await connection.execute('UPDATE Perfil_Acceso SET estado = FALSE WHERE id = ?', [id]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'Perfil de Acceso no encontrado para desactivar.' });
      }
      // Log activity for deactivation
      await logActivity(
          user_id,
          user_name,
          'DEACTIVATE', // Changed action type to DEACTIVATE for soft delete
          'PERFILES_ACCESO',
          `Perfil de acceso con ID ${id} desactivado.`,
          ip_address
      );
      return res.status(200).json({ message: 'Perfil de Acceso desactivado exitosamente.' });
    } else {
      // Si el método no es GET, PUT o DELETE, se devuelve un 405 Method Not Allowed
      res.setHeader('Allow', ['GET', 'PUT', 'DELETE']); // Informa al cliente qué métodos están permitidos
      return res.status(405).json({ message: 'Método no permitido.' });
    }
  } catch (error) {
    console.error('Error en la API de Perfiles de Acceso por ID:', error);
    if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: 'Ya existe un perfil con este nombre.' });
    }
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}
