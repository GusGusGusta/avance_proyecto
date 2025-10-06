// pages/api/admin/users/index.js
import { getConnection } from '../../../../lib/db';
import bcrypt from 'bcryptjs';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  let connection;
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  let actingUserId = null, actingUserName = null;

  const authToken = req.cookies.authToken;
  if (authToken) {
    try {
      const decoded = jwt.decode(authToken);
      actingUserId = decoded.userId;
      actingUserName = decoded.userName || null;
    } catch (error) { console.warn('Token de log inválido:', error); }
  }
  
  let rut, correo;

  try {
    connection = await getConnection();
    
    if (req.method === 'GET') {
      const [rows] = await connection.execute(`
        SELECT
            u.id AS user_id, u.rut AS user_rut, u.correo, u.estado AS user_estado,
            p.id AS perfil_id, p.nombres, p.apellidos, p.fecha_nacimiento, p.fecha_ingreso,
            p.region, p.comuna, p.imagen_url, p.cargo_ID, p.equipo_ce_id, p.grupo_digi_id, 
            p.kam_id, p.perfil_acceso_id, p.supervisor_directo_id, p.jefe_zona_id,
            c.nombre AS cargo_nombre, ece.nombre AS equipo_ce_nombre,
            gd.nombre AS grupo_digi_nombre, k.nombre AS kam_nombre,
            pa.nombre AS perfil_acceso_nombre,
            sup.nombres AS supervisor_nombres, sup.apellidos AS supervisor_apellidos,
            jz.nombres AS jefe_zona_nombres, jz.apellidos AS jefe_zona_apellidos
        FROM Usuarios u
        LEFT JOIN Perfiles p ON u.id = p.user_id
        LEFT JOIN Cargos c ON p.cargo_ID = c.id
        LEFT JOIN Equipo_CE ece ON p.equipo_ce_id = ece.id
        LEFT JOIN Grupo_Digi gd ON p.grupo_digi_id = gd.id
        LEFT JOIN KAM k ON p.kam_id = k.id
        LEFT JOIN Perfil_Acceso pa ON p.perfil_acceso_id = pa.id
        LEFT JOIN Perfiles sup ON p.supervisor_directo_id = sup.id
        LEFT JOIN Perfiles jz ON p.jefe_zona_id = jz.id
        ORDER BY u.id DESC
      `);
      return res.status(200).json(rows);
    } 
    
    else if (req.method === 'POST') {
      await connection.beginTransaction();
      const body = req.body;
      rut = body.rut;
      correo = body.correo;

      if (!body.rut || !body.correo || !body.password || !body.nombres || !body.apellidos || !body.cargo_id || !body.perfil_acceso_id) {
        await connection.rollback();
        return res.status(400).json({ message: 'RUT, correo, contraseña, nombres, apellidos, cargo y perfil de acceso son obligatorios.' });
      }
      const hashedPassword = await bcrypt.hash(body.password, 10);
      const [usuarioResult] = await connection.execute(
        `INSERT INTO Usuarios (rut, correo, password_hash, estado) VALUES (?, ?, ?, TRUE)`,
        [rut, correo, hashedPassword]
      );
      const newUserId = usuarioResult.insertId;

      const params = [
        newUserId, body.rut, body.nombres, body.apellidos, body.fecha_nacimiento || null, body.fecha_ingreso || null,
        body.cargo_id,
        (body.supervisor_directo_id === '' || body.supervisor_directo_id === '99999') ? null : body.supervisor_directo_id,
        (body.jefe_zona_id === '' || body.jefe_zona_id === '99999') ? null : body.jefe_zona_id,
        (body.equipo_ce_id === '' || body.equipo_ce_id === '99999') ? null : body.equipo_ce_id,
        (body.grupo_digi_id === '' || body.grupo_digi_id === '99999') ? null : body.grupo_digi_id,
        (body.kam_id === '' || body.kam_id === '99999') ? null : body.kam_id,
        body.perfil_acceso_id,
        body.region || null, body.comuna || null, body.imagen_url || null, true
      ];
      
      await connection.execute(
        `INSERT INTO Perfiles (
          user_id, rut, nombres, apellidos, fecha_nacimiento, fecha_ingreso, cargo_ID, 
          supervisor_directo_id, jefe_zona_id, equipo_ce_id, grupo_digi_id, kam_id, 
          perfil_acceso_id, region, comuna, imagen_url, estado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params
      );
      await connection.commit();
      await logActivity(actingUserId, actingUserName, 'CREATE_USER', 'USUARIOS', `Usuario y perfil creados: ${body.nombres} ${body.apellidos} (ID: ${newUserId}).`, ipAddress);
      return res.status(201).json({ message: 'Usuario creado exitosamente.', userId: newUserId });
    }
    
    else {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).end(`Method ${req.method} Not Allowed`);
    }
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Error en API de usuarios:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: `El RUT '${rut}' o el correo '${correo}' ya están registrados.` });
    }
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}



