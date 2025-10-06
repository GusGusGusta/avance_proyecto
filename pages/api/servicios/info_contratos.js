// pages/api/servicios/info_contratos.js
import { getConnection } from '../../../lib/db';
import { logActivity } from '../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  let connection;
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  let actingUserId = null;
  let actingUserName = null;

  // Verificar autenticación
  const authToken = req.cookies.authToken;
  if (authToken) {
    try {
      const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
      actingUserId = decoded.id;
      actingUserName = decoded.nombre;
    } catch (error) {
      console.error('Error al verificar token:', error);
    }
  }

  try {
    connection = await getConnection();

    if (req.method === 'GET') {
      const { date, start_date, end_date, weekly } = req.query;

      if (weekly && start_date && end_date) {
        // Consulta para estadísticas semanales
        const [weeklyRows] = await connection.execute(`
          SELECT 
            DATE(fecha_hora) as fecha,
            COUNT(*) as total_contratos,
            SUM(CASE WHEN estado_solicitud = 'solicitud_recibida' THEN 1 ELSE 0 END) as recibidas,
            SUM(CASE WHEN estado_solicitud = 'procesando' THEN 1 ELSE 0 END) as en_proceso,
            SUM(CASE WHEN estado_solicitud = 'terminada' THEN 1 ELSE 0 END) as terminadas,
            SUM(COALESCE(monto_pago_cliente, 0)) as monto_total,
            tipo_servicio
          FROM contrataciones_hogar 
          WHERE DATE(fecha_hora) BETWEEN ? AND ?
          GROUP BY DATE(fecha_hora), tipo_servicio
          ORDER BY fecha DESC
        `, [start_date, end_date]);

        return res.status(200).json({
          success: true,
          weeklyData: weeklyRows
        });
      }

      if (date) {
        // Consulta para contratos de un día específico
        const [contractRows] = await connection.execute(`
          SELECT 
            id_solicitud,
            fecha_hora,
            tipo_servicio,
            nombre_cliente,
            rut_cliente,
            plan_solicitado,
            estado_solicitud,
            monto_pago_cliente,
            empresa_cliente,
            direccion_instalacion,
            telefono_cliente,
            email_cliente,
            observaciones
          FROM contrataciones_hogar 
          WHERE DATE(fecha_hora) = ? OR (estado_solicitud = 'solicitud_recibida' AND DATE(fecha_hora) < ?)
          ORDER BY fecha_hora DESC
        `, [date, date]);

        return res.status(200).json({
          success: true,
          data: contractRows
        });
      }

      // Si no se especifica fecha, devolver contratos del día actual
      const today = new Date().toISOString().split('T')[0];
      const [todayRows] = await connection.execute(`
        SELECT 
          id_solicitud,
          fecha_hora,
          tipo_servicio,
          nombre_cliente,
          rut_cliente,
          plan_solicitado,
          estado_solicitud,
          monto_pago_cliente,
          empresa_cliente,
          direccion_instalacion,
          telefono_cliente,
          email_cliente,
          observaciones
        FROM contrataciones_hogar 
        WHERE DATE(fecha_hora) = ?
        ORDER BY fecha_hora DESC
      `, [today]);

      return res.status(200).json({
        success: true,
        data: todayRows
      });

    } else {
      res.setHeader('Allow', ['GET']);
      return res.status(405).json({ message: `Método ${req.method} no permitido` });
    }

  } catch (error) {
    console.error('Error en API info_contratos:', error);
    
    if (actingUserId && actingUserName) {
      await logActivity(
        actingUserId, 
        actingUserName, 
        'API_ERROR', 
        'INFO_CONTRATOS', 
        `Error en API info_contratos: ${error.message}`, 
        ipAddress
      );
    }

    return res.status(500).json({ 
      success: false,
      message: 'Error interno del servidor',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    if (connection) {
      connection.end();
    }
  }
}