// pages/api/contrataciones/stats.js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
  let connection;

  try {
    connection = await getConnection();

    if (req.method === 'GET') {
      const { fecha, tipo_servicio = 'movil' } = req.query;
      
      let query = `
        SELECT 
          estado_solicitud,
          COUNT(*) as count
        FROM contrataciones 
        WHERE tipo_servicio = ?
      `;
      
      const params = [tipo_servicio];
      
      if (fecha) {
        query += ` AND (
          (estado_solicitud = 'solicitud_recivida' AND DATE(fecha_hora) <= ?) OR
          (estado_solicitud != 'solicitud_recivida' AND DATE(fecha_hora) = ?)
        )`;
        params.push(fecha, fecha);
      }
      
      query += ` GROUP BY estado_solicitud`;
      
      const [rows] = await connection.execute(query, params);
      
      // Formatear respuesta con todos los estados posibles
      const stats = {
        solicitud_recivida: 0,
        procesando: 0,
        terminada: 0,
        eliminada: 0,
        ofuscada: 0,
        total: 0
      };
      
      rows.forEach(row => {
        stats[row.estado_solicitud] = row.count;
        stats.total += row.count;
      });
      
      return res.status(200).json(stats);
      
    } else {
      res.setHeader('Allow', ['GET']);
      return res.status(405).end(`Method ${req.method} Not Allowed`);
    }
  } catch (error) {
    console.error('Error en API de estadísticas de contrataciones:', error);
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}


