// pages/api/admin/user-info/[id].js
import { getConnection } from '../../../../lib/db';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  let connection;
  
  // Verificar autenticación
  const authToken = req.cookies.authToken;
  if (!authToken) {
    return res.status(401).json({ message: 'Token de autenticación requerido' });
  }

  try {
    const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
    if (!decoded.userId) {
      return res.status(401).json({ message: 'Token inválido' });
    }
  } catch (error) {
    return res.status(401).json({ message: 'Token inválido' });
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  const { id } = req.query;
  
  if (!id) {
    return res.status(400).json({ message: 'ID de usuario requerido' });
  }

  try {
    connection = await getConnection();
    
    const [rows] = await connection.execute(`
      SELECT
          u.id AS user_id,
          u.rut AS user_rut,
          u.correo,
          p.id AS perfil_id,
          p.nombres,
          p.apellidos,
          p.region,
          p.comuna,
          p.supervisor_directo_id,
          p.jefe_zona_id,
          p.cargo_ID,
          c.nombre AS cargo_nombre,
          sup.id AS supervisor_id,
          sup.nombres AS supervisor_nombres,
          sup.apellidos AS supervisor_apellidos,
          jz.id AS jefe_zona_id_info,
          jz.nombres AS jefe_zona_nombres,
          jz.apellidos AS jefe_zona_apellidos,
          p.region AS zona_venta
      FROM Usuarios u
      LEFT JOIN Perfiles p ON u.id = p.user_id
      LEFT JOIN Cargos c ON p.cargo_ID = c.id
      LEFT JOIN Perfiles sup ON p.supervisor_directo_id = sup.id
      LEFT JOIN Perfiles jz ON p.jefe_zona_id = jz.id
      WHERE u.id = ?
    `, [id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }
    
    const userInfo = rows[0];
    
    // Formatear la respuesta
    const response = {
      user_id: userInfo.user_id,
      rut: userInfo.user_rut,
      correo: userInfo.correo,
      nombres: userInfo.nombres,
      apellidos: userInfo.apellidos,
      region: userInfo.region,
      comuna: userInfo.comuna,
      zona_venta: userInfo.zona_venta,
      cargo: {
        id: userInfo.cargo_ID,
        nombre: userInfo.cargo_nombre
      },
      supervisor: userInfo.supervisor_id ? {
        id: userInfo.supervisor_id,
        nombres: userInfo.supervisor_nombres,
        apellidos: userInfo.supervisor_apellidos
      } : null,
      jefe_zona: userInfo.jefe_zona_id_info ? {
        id: userInfo.jefe_zona_id_info,
        nombres: userInfo.jefe_zona_nombres,
        apellidos: userInfo.jefe_zona_apellidos
      } : null
    };
    
    return res.status(200).json(response);
    
  } catch (error) {
    console.error('Error al obtener información del usuario:', error);
    return res.status(500).json({ message: 'Error interno del servidor' });
  } finally {
    if (connection) {
      connection.end();
    }
  }
}