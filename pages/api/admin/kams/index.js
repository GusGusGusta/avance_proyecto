// pages/api/admin/kams/index.js
import { getConnection } from '../../../../lib/db'; // Asegúrate de que la ruta a db.js sea correcta
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt to get user info

export default async function handler(req, res) {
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
      // Obtener todos los KAMs, incluyendo el nuevo campo 'equipo'
      const [rows] = await connection.execute('SELECT id, nombre, equipo, correo, numero, estado FROM KAM ORDER BY nombre');
      return res.status(200).json(rows);
    } else if (req.method === 'POST') {
      // Aceptar el nuevo campo 'equipo' en el cuerpo de la solicitud
      const { nombre, equipo, correo, numero, estado = true } = req.body; // estado por defecto a true
      if (!nombre) {
        return res.status(400).json({ message: 'El nombre del KAM es obligatorio.' });
      }

      // Insertar nuevo KAM, incluyendo 'equipo'
      const [result] = await connection.execute(
        'INSERT INTO KAM (nombre, equipo, correo, numero, estado) VALUES (?, ?, ?, ?, ?)',
        [nombre, equipo || null, correo || null, numero || null, estado] // Usar null si el campo es opcional
      );
      // Log activity for creation
      await logActivity(
        actingUserId,
        actingUserName,
        'CREATE',
        'KAMS',
        `Nuevo KAM con ID ${result.insertId} (${nombre}) creado.`,
        ipAddress
      );
      return res.status(201).json({ message: 'KAM creado exitosamente.', id: result.insertId });
    } else {
      return res.status(405).json({ message: 'Método no permitido.' });
    }
  } catch (error) {
    console.error('Error en la API de KAMs:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      let errorMessage = 'Ya existe un KAM con este nombre o correo.';
      // Manejar error de entrada duplicada para el campo 'equipo'
      if (error.message.includes('nombre')) {
        errorMessage = 'El nombre del KAM ya existe.';
      } else if (error.message.includes('correo')) {
        errorMessage = 'El correo del KAM ya existe.';
      } else if (error.message.includes('equipo')) { // Nuevo manejo para 'equipo'
        errorMessage = 'Ya existe un KAM con este equipo asignado.';
      }
      return res.status(409).json({ message: errorMessage }); // 409 Conflict
    }
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}



