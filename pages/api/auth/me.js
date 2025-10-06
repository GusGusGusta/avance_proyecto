// pages/api/auth/me.js
import jwt from 'jsonwebtoken';
import { logActivity } from '../../../lib/logActivity';
import { getConnection } from '../../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Método no permitido' });
  }

  let connection;
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  try {
    const token = req.cookies.authToken;
    if (!token) {
      return res.status(401).json({ message: 'No autenticado. Token no encontrado.' });
    }

    const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
    
    connection = await getConnection();
    
    // âœ… CONSULTA CORREGIDA: Ahora selecciona 'p.rut' en lugar de 'p.rut_usuario'
    const [userProfileRows] = await connection.execute(
      `SELECT p.perfil_acceso_id, p.imagen_url, p.rut 
       FROM Perfiles p
       JOIN Perfil_Acceso pa ON p.perfil_acceso_id = pa.id 
       WHERE p.user_id = ? AND p.estado = TRUE AND pa.estado = TRUE`,
      [decodedToken.userId]
    );

    let permissions = [];
    let imageUrl = null;
    let userRut = null; // Variable para almacenar el RUT

    if (userProfileRows.length > 0) {
      const perfil = userProfileRows[0];
      imageUrl = perfil.imagen_url; // Guardamos la URL de la imagen
      userRut = perfil.rut; // âœ… Asignamos el valor de 'perfil.rut' a userRut

      // Obtener permisos usando el perfilAccesoId del token
      if (decodedToken.perfilAccesoId) {
        const [permisosRows] = await connection.execute(
          `SELECT p.codigo FROM Permisos p
           JOIN Perfil_Acceso_Permisos pap ON p.id = pap.permiso_id
           WHERE pap.perfil_acceso_id = ? AND p.estado = TRUE`,
          [decodedToken.perfilAccesoId]
        );
        permissions = permisosRows.map(row => row.codigo);
      }
    }

    // âœ… RESPUESTA CON RUT: Se añade la URL de la imagen y el RUT del usuario
    res.status(200).json({
      userId: decodedToken.userId,
      userName: decodedToken.userName,
      userRole: decodedToken.userRole,
      permissions: permissions,
      imageUrl: imageUrl,
      userRut: userRut // Añade el RUT del usuario a la respuesta
    });

  } catch (error) {
    await logActivity(null, null, 'AUTH_ERROR', 'AUTENTICACION', `Error al verificar token: ${error.message}`, ipAddress || req.connection.remoteAddress);
    res.status(401).json({ message: 'Token inválido o expirado.' });
  } finally {
    if (connection) connection.end();
  }
}



