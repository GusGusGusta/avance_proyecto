import { query } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'PUT') {
    try {
      const {
        comuna,
        region,
        zona_porcentaje,
        tipo_validacion,
        estado,
        clasificacion,
        num_clientes,
        tipos_servicios,
        latitud,
        longitud,
        observaciones,
        radio_circunferencia
      } = req.body;

      if (!comuna || !region) {
        return res.status(400).json({ error: 'Comuna y región son requeridos' });
      }

      const result = await query(`
        UPDATE mapa_info SET
          comuna = ?,
          region = ?,
          zona_porcentaje = ?,
          tipo_validacion = ?,
          estado = ?,
          clasificacion = ?,
          num_clientes = ?,
          tipos_servicios = ?,
          latitud = ?,
          longitud = ?,
          observaciones = ?,
          radio_circunferencia = ?,
          updated_at = NOW()
        WHERE id = ?
      `, [
        comuna,
        region,
        zona_porcentaje || null,
        tipo_validacion || null,
        estado || 'Activo',
        clasificacion || null,
        num_clientes || null,
        tipos_servicios || null,
        latitud || null,
        longitud || null,
        observaciones || null,
        radio_circunferencia || 1000,
        id
      ]);

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Ubicación no encontrada' });
      }

      await logActivity('mapa_info', 'update', { id, comuna, region });

      console.log(`Ubicación actualizada: ID ${id} - ${comuna}, ${region}`);
      res.status(200).json({ message: 'Ubicación actualizada exitosamente' });
    } catch (error) {
      console.error('Error updating mapa info:', error);
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  } else if (req.method === 'DELETE') {
    try {
      const result = await query('DELETE FROM mapa_info WHERE id = ?', [id]);
      
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Ubicación no encontrada' });
      }

      await logActivity('mapa_info', 'delete', { id });
      console.log(`Ubicación eliminada: ID ${id}`);
      res.status(200).json({ message: 'Ubicación eliminada exitosamente' });
    } catch (error) {
      console.error('Error deleting mapa info:', error);
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  } else {
    res.setHeader('Allow', ['PUT', 'DELETE']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}