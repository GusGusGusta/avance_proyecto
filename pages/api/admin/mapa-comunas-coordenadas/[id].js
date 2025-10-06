import { query } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
  const { id } = req.query;
  
  try {
    if (req.method === 'GET') {
      // Obtener comuna específica por ID
      const sql = 'SELECT * FROM mapa_comunas_coordenadas WHERE id = ?';
      const result = await query(sql, [id]);
      
      if (result.length === 0) {
        return res.status(404).json({ error: 'Comuna no encontrada' });
      }
      
      return res.status(200).json(result[0]);
      
    } else if (req.method === 'PUT') {
      // Actualizar comuna
      const {
        region,
        comuna,
        latitud,
        longitud,
        radio,
        zona,
        tipo_validacion,
        estado
      } = req.body;
      
      // Validaciones
      if (!region || !comuna || !latitud || !longitud) {
        return res.status(400).json({
          error: 'Los campos region, comuna, latitud y longitud son obligatorios'
        });
      }
      
      // Validar tipos de datos
      if (typeof latitud !== 'number' || typeof longitud !== 'number') {
        return res.status(400).json({
          error: 'Latitud y longitud deben ser números'
        });
      }
      
      // Validar rangos de coordenadas (Chile)
      if (latitud < -56 || latitud > -17 || longitud < -110 || longitud > -66) {
        return res.status(400).json({
          error: 'Las coordenadas están fuera del rango válido para Chile'
        });
      }
      
      // Validar radio
      if (radio && (radio < 500 || radio > 50000)) {
        return res.status(400).json({
          error: 'El radio debe estar entre 500 y 50000 metros'
        });
      }
      
      // Verificar que la comuna existe
      const checkSql = 'SELECT id FROM mapa_comunas_coordenadas WHERE id = ?';
      const existing = await query(checkSql, [id]);
      
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Comuna no encontrada' });
      }
      
      const sql = `
        UPDATE mapa_comunas_coordenadas 
        SET region = ?, comuna = ?, latitud = ?, longitud = ?, radio = ?, 
            zona = ?, tipo_validacion = ?, estado = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `;
      
      await query(sql, [
        region,
        comuna.toUpperCase(),
        latitud,
        longitud,
        radio || 3000,
        zona,
        tipo_validacion,
        estado !== undefined ? estado : true,
        id
      ]);
      
      await logActivity(null, null, 'UPDATE_COMUNA', 'MAPA_ADMIN', `Comuna actualizada: ID ${id} - ${comuna}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
      
      return res.status(200).json({
        message: 'Comuna actualizada exitosamente'
      });
      
    } else if (req.method === 'DELETE') {
      // Eliminar comuna
      
      // Verificar que la comuna existe
      const checkSql = 'SELECT id, comuna FROM mapa_comunas_coordenadas WHERE id = ?';
      const existing = await query(checkSql, [id]);
      
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Comuna no encontrada' });
      }
      
      // Verificar si hay puntos de interés asociados
      const pointsSql = 'SELECT COUNT(*) as count FROM mapa_puntos_interes WHERE comuna = ?';
      const pointsResult = await query(pointsSql, [existing[0].comuna]);
      
      if (pointsResult[0].count > 0) {
        return res.status(400).json({
          error: `No se puede eliminar la comuna porque tiene ${pointsResult[0].count} puntos de interés asociados`
        });
      }
      
      const sql = 'DELETE FROM mapa_comunas_coordenadas WHERE id = ?';
      await query(sql, [id]);
      
      await logActivity(null, null, 'DELETE_COMUNA', 'MAPA_ADMIN', `Comuna eliminada: ID ${id} - ${existing[0].comuna}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
      
      return res.status(200).json({
        message: 'Comuna eliminada exitosamente'
      });
      
    } else {
      res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
      return res.status(405).json({ error: 'Método no permitido' });
    }
    
  } catch (error) {
    await logActivity(null, null, 'ERROR', 'MAPA_ADMIN', `Error en API mapa-comunas-coordenadas/${id}: ${error.message}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
    
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Ya existe una comuna con ese nombre en la región especificada'
      });
    }
    
    return res.status(500).json({
      error: 'Error interno del servidor'
    });
  }
}