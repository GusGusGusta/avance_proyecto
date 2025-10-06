// pages/api/admin/permisos/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt

export default async function handler(req, res) {
  let connection;
  const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  let user_id = null;
  let user_name = null;
  if (req.method === 'POST') { // Only need token for POST in this file
      const token = req.cookies.authToken;
      if (token) {
          try {
              const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
              user_id = decodedToken.userId;
              user_name = decodedToken.userName;
          } catch (error) {
              console.error("Error al decodificar token para registro de actividad:", error.message);
          }
      }
  }

  try {
    connection = await getConnection();
    if (req.method === 'GET') {
      // âœ… 1. AÃ‘ADIMOS 'modulo', 'pagina', 'tipoPermiso' A LA CONSULTA PARA OBTENER LOS GRUPOS
      const [rows] = await connection.execute(
        'SELECT id, nombre, codigo, descripcion, modulo, pagina, tipoPermiso, estado FROM Permisos ORDER BY modulo, pagina, nombre'
      );
      return res.status(200).json(rows);

    } else if (req.method === 'POST') {
      // âœ… 2. AÃ‘ADIMOS 'modulo', 'pagina', 'tipoPermiso' AL CREAR UN NUEVO PERMISO
      const { nombre, codigo, descripcion, modulo, pagina, tipoPermiso, estado = true } = req.body;
      
      // âœ… 3. ACTUALIZAMOS LA VALIDACIÃ“N PARA INCLUIR TODOS LOS CAMPOS NECESARIOS
      if (!nombre || !codigo || !modulo || !pagina || !tipoPermiso) {
        return res.status(400).json({ message: 'Nombre, código, módulo, página y tipo de permiso son obligatorios.' });
      }

      // âœ… 4. ACTUALIZAMOS LA INSERCIÃ“N PARA INCLUIR EL MÃ“DULO, PÃGINA Y TIPO DE PERMISO
      const [result] = await connection.execute(
        'INSERT INTO Permisos (nombre, codigo, descripcion, modulo, pagina, tipoPermiso, estado) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [nombre, codigo, descripcion, modulo, pagina, tipoPermiso, estado]
      );
      // Log activity for creation
      await logActivity(
          user_id,
          user_name,
          'CREATE',
          'PERMISOS',
          `Nuevo permiso con ID ${result.insertId} y código ${codigo} creado.`,
          ip_address
      );
      return res.status(201).json({ message: 'Permiso creado exitosamente.', id: result.insertId });

    } else {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ message: 'Método no permitido.' });
    }
  } catch (error) {
    console.error('Error en la API de Permisos:', error);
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



