// pages/api/admin/permisos/[id].js
import { getConnection } from '../../../../lib/db'; // Asegúrate de que la ruta a db.js sea correcta
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt

export default async function handler(req, res) {
  const { id } = req.query; // Obtener el ID de la URL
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
      // ✅ 1. OBTENER 'modulo', 'pagina', 'tipoPermiso' AL OBTENER UN PERMISO POR ID
      const [rows] = await connection.execute('SELECT id, nombre, codigo, descripcion, modulo, pagina, tipoPermiso, estado FROM Permisos WHERE id = ?', [id]);
      if (rows.length === 0) {
        return res.status(404).json({ message: 'Permiso no encontrado.' });
      }
      return res.status(200).json(rows[0]);
    } else if (req.method === 'PUT') {
      // ✅ 2. AÑADIMOS 'modulo', 'pagina', 'tipoPermiso' PARA LA ACTUALIZACIÓN
      const { nombre, codigo, descripcion, modulo, pagina, tipoPermiso, estado } = req.body;
      if (!nombre || !codigo || !modulo || !pagina || !tipoPermiso) {
        return res.status(400).json({ message: 'Nombre, código, módulo, página y tipo de permiso son obligatorios.' });
      }
      // Actualizar Permiso
      const [result] = await connection.execute(
        'UPDATE Permisos SET nombre = ?, codigo = ?, descripcion = ?, modulo = ?, pagina = ?, tipoPermiso = ?, estado = ? WHERE id = ?',
        [nombre, codigo, descripcion, modulo, pagina, tipoPermiso, estado, id]
      );
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'Permiso no encontrado para actualizar.' });
      }
      // Log activity for update
      await logActivity(
          user_id,
          user_name,
          'UPDATE',
          'PERMISOS',
          `Permiso con ID ${id} y código ${codigo} actualizado. Estado: ${estado ? 'Activo' : 'Inactivo'}.`,
          ip_address
      );
      return res.status(200).json({ message: 'Permiso actualizado exitosamente.' });
    } else if (req.method === 'DELETE') { 
      // ✅ CAMBIO CLAVE: Ahora se actualiza el estado a FALSE (desactivación lógica)
      const [result] = await connection.execute('UPDATE Permisos SET estado = FALSE WHERE id = ?', [id]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'Permiso no encontrado para desactivar.' });
      }
      // Log activity for deactivation
      await logActivity(
          user_id,
          user_name,
          'DEACTIVATE', // Changed action type to DEACTIVATE for soft delete
          'PERMISOS',
          `Permiso con ID ${id} desactivado.`,
          ip_address
      );
      return res.status(200).json({ message: 'Permiso desactivado exitosamente.' });
    } else {
      return res.status(405).json({ message: 'Método no permitido.' });
    }
  } catch (error) {
    console.error('Error en la API de Permisos por ID:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      let errorMessage = 'Ya existe un permiso con este nombre o código.';
      if (error.message.includes('nombre')) {
        errorMessage = 'El nombre del permiso ya existe.';
      } else if (error.message.includes('codigo')) {
        errorMessage = 'El código del permiso ya existe.';
      }
      return res.status(409).json({ message: errorMessage });
    }
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}
