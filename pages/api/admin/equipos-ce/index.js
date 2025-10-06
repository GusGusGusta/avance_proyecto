// pages/api/admin/equipos-ce/index.js
import { getConnection } from '../../../../lib/db';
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
      // âœ… CONSULTA CORREGIDA: Ahora selecciona todos los campos necesarios
      const [rows] = await connection.execute(`
        SELECT 
          ec.*, 
          COUNT(p.equipo_ce_id) as user_count
        FROM Equipo_CE ec
        LEFT JOIN Perfiles p ON ec.id = p.equipo_ce_id
        GROUP BY ec.id
        ORDER BY ec.equipo, ec.nombre
      `);
      return res.status(200).json(rows);
    } 
    else if (req.method === 'POST') {
        let { equipo, rut, nombre, cuenta_andes, desc_cargo, empresa, usuario_ce, clave_ce, observacion, tipo, estado = true } = req.body;
        if (equipo) equipo = equipo.toUpperCase();
        if (rut) rut = rut.toUpperCase();
        if (nombre) nombre = nombre.toUpperCase();
        if (empresa) empresa = empresa.toUpperCase();
        if (tipo) tipo = tipo.toUpperCase();

        const [result] = await connection.execute(
            `INSERT INTO Equipo_CE (equipo, rut, nombre, cuenta_andes, desc_cargo, empresa, usuario_ce, clave_ce, observacion, tipo, estado) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [equipo, rut, nombre, cuenta_andes, desc_cargo, empresa, usuario_ce, clave_ce, observacion, tipo, estado]
        );
        // Log activity for creation
        await logActivity(
            actingUserId,
            actingUserName,
            'CREATE',
            'EQUIPOS_CE',
            `Nuevo registro de Equipo CE con ID ${result.insertId} (${nombre}) creado.`,
            ipAddress
        );
        return res.status(201).json({ message: 'Registro de Equipo CE creado exitosamente.', id: result.insertId });
    } else {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ message: `Método ${req.method} no permitido.` });
    }
    } catch (error) {
            console.error('Error en la API de Equipo_CE:', error);
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({ message: 'El RUT de este registro ya existe.' });
            }
            return res.status(500).json({ message: 'Error interno del servidor.' });
        } finally {
            if (connection) connection.end();
        }
}



