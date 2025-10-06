import { query } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const ubicaciones = await query(`
        SELECT * FROM mapa_info 
        ORDER BY region, comuna
      `);
      
      res.status(200).json(ubicaciones);
    } catch (error) {
      console.error('Error fetching mapa info:', error);
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  } else if (req.method === 'POST') {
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
        INSERT INTO mapa_info (
          comuna, region, zona_porcentaje, tipo_validacion, estado,
          clasificacion, num_clientes, tipos_servicios, latitud, longitud, observaciones, radio_circunferencia
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        radio_circunferencia || 1000
      ]);

      await logActivity('mapa_info', 'create', { comuna, region });

      console.log(`Nueva ubicación creada: ${comuna}, ${region}`);
      res.status(201).json({ id: result.insertId, message: 'Ubicación creada exitosamente' });
    } catch (error) {
      console.error('Error creating mapa info:', error);
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}