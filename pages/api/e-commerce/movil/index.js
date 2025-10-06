// pages/api/contrataciones/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  let connection;
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  let actingUserId = null;
  let actingUserName = null;

  const authToken = req.cookies.authToken;
  if (authToken) {
    try {
      const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
      actingUserId = decoded.userId;
      actingUserName = decoded.userName || null;
    } catch (error) { 
      console.warn('Token de log inválido:', error); 
    }
  }

  try {
    connection = await getConnection();

    if (req.method === 'GET') {
      const { fecha, tipo_servicio = 'movil' } = req.query;
      
      let query = `
        SELECT 
          id,
          id_solicitud,
          fecha_hora,
          tipo_servicio,
          id_chat,
          plan_solicitado,
          nombre_cliente,
          rut_cliente,
          numero_contacto_cliente,
          direccion_cliente,
          empresa_cliente,
          monto_pago_cliente,
          executive_assigned,
          fecha_contratacion,
          fecha_nacimiento_cliente,
          genero_cliente,
          id_estado,
          numero_serie_chip,
          estado_solicitud,
          mensaje_original
        FROM contrataciones 
        WHERE tipo_servicio = ?
      `;
      
      const params = [tipo_servicio];
      
      if (fecha) {
        // Para solicitudes recibidas, mostrar desde la fecha hacia adelante
        query += ` AND (
          (estado_solicitud = 'solicitud_recibida' AND DATE(fecha_hora) <= ?) OR
          (estado_solicitud != 'solicitud_recibida' AND DATE(fecha_hora) = ?)
        )`;
        params.push(fecha, fecha);
      }
      
      query += ` ORDER BY fecha_hora DESC`;
      
      const [rows] = await connection.execute(query, params);
      return res.status(200).json(rows);
      
    } else if (req.method === 'POST') {
      await connection.beginTransaction();
      
      const {
        id_solicitud,
        tipo_servicio = 'movil',
        id_chat,
        plan_solicitado,
        nombre_cliente,
        rut_cliente,
        numero_contacto_cliente,
        direccion_cliente,
        empresa_cliente,
        monto_pago_cliente,
        fecha_nacimiento_cliente,
        genero_cliente,
        id_estado,
        numero_serie_chip,
        mensaje_original,
        executive_assigned
      } = req.body;

      if (!id_solicitud || !nombre_cliente || !rut_cliente) {
        await connection.rollback();
        return res.status(400).json({ message: 'ID solicitud, nombre y RUT del cliente son obligatorios.' });
      }

      const [result] = await connection.execute(
        `INSERT INTO contrataciones (
          id_solicitud, tipo_servicio, id_chat, plan_solicitado, nombre_cliente, 
          rut_cliente, numero_contacto_cliente, direccion_cliente, empresa_cliente, 
          monto_pago_cliente, executive_assigned, fecha_contratacion, fecha_nacimiento_cliente, 
          genero_cliente, id_estado, numero_serie_chip, estado_solicitud, mensaje_original
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id_solicitud, tipo_servicio, id_chat || null, plan_solicitado || null, nombre_cliente,
          rut_cliente, numero_contacto_cliente || null, direccion_cliente || null, empresa_cliente || null,
          monto_pago_cliente || null, executive_assigned || null, new Date(), fecha_nacimiento_cliente || null,
          genero_cliente || null, id_estado || 1, numero_serie_chip || null, 'solicitud_recibida', mensaje_original || null
        ]
      );

      // Registrar en control_contrataciones solo si tenemos un usuario válido
      if (actingUserId) {
        const controlId = `ctrl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        await connection.execute(
          `INSERT INTO control_contrataciones (
            id_control_estado, id_contratacion, id_usuario_accion, nombre_usuario_accion,
            perfil_usuario_accion, tipo_accion, estado_anterior, estado_nuevo, observaciones
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            controlId, result.insertId, actingUserId, actingUserName || 'Sistema',
            'Usuario', 'creacion', null, 'solicitud_recibida', 'Contratación creada'
          ]
        );
      }

      await connection.commit();
      await logActivity(actingUserId, actingUserName || 'Sistema', 'CREATE_CONTRATACION', 'CONTRATACIONES', `Contratación "${id_solicitud}" creada.`, ipAddress);
      return res.status(201).json({ message: 'Contratación creada exitosamente.', id: result.insertId });
      
    } else {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).end(`Method ${req.method} Not Allowed`);
    }
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Error en API de contrataciones:', error);
    await logActivity(actingUserId, actingUserName || 'Sistema', 'API_ERROR', 'CONTRATACIONES', `Error en API de contrataciones. Error: ${error.message}`, ipAddress);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Ya existe una contratación con este ID de solicitud.' });
    }
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}



