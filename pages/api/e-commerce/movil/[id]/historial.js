// pages/api/contrataciones/[id]/historial.js
import { getConnection } from '../../../../../lib/db';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const { id } = req.query;
    
    if (!id) {
      return res.status(400).json({ message: 'ID de contratación requerido.' });
    }

    try {
      const connection = await getConnection();
      
      // Verificar que la contratación existe
      const [contratacionRows] = await connection.execute(
        'SELECT id FROM contrataciones WHERE id = ?',
        [id]
      );
      
      if (contratacionRows.length === 0) {
        connection.end();
        return res.status(404).json({ message: 'Contratación no encontrada.' });
      }

      // Obtener historial de control_contrataciones
      const [historialRows] = await connection.execute(
        `SELECT 
          cc.id,
          cc.id_control_estado,
          cc.id_contratacion,
          cc.id_usuario_accion,
          cc.nombre_usuario_accion,
          cc.perfil_usuario_accion,
          cc.tipo_accion,
          cc.estado_anterior,
          cc.estado_nuevo,
          cc.cambios_json,
          cc.observaciones,
          cc.fecha_hora_accion
        FROM control_contrataciones cc
        WHERE cc.id_contratacion = ?
        ORDER BY cc.fecha_hora_accion DESC`,
        [id]
      );

      connection.end();
      return res.status(200).json(historialRows || []);
      
    } catch (error) {
      console.error('Error en API de historial de contrataciones:', error);
      return res.status(500).json({ message: 'Error interno del servidor.' });
    }
  } else {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}