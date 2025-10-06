import { query } from '../../../lib/db';
import { logActivity } from '../../../lib/logger';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    console.log('Iniciando migración para agregar campo radio_circunferencia...');
    
    // Verificar si la columna ya existe
    const checkColumn = await query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_NAME = 'mapa_info' 
      AND COLUMN_NAME = 'radio_circunferencia'
      AND TABLE_SCHEMA = DATABASE()
    `);
    
    if (checkColumn.length > 0) {
      return res.status(200).json({ 
        message: 'La columna radio_circunferencia ya existe',
        alreadyExists: true
      });
    }
    
    // Agregar la columna radio_circunferencia
    await query(`
      ALTER TABLE mapa_info 
      ADD COLUMN radio_circunferencia INT DEFAULT 1000 COMMENT 'Radio de la circunferencia en metros'
    `);
    
    console.log('Columna radio_circunferencia agregada exitosamente');
    
    // Actualizar registros existentes con valores por defecto
    await query(`
      UPDATE mapa_info 
      SET radio_circunferencia = CASE 
          WHEN UPPER(comuna) IN ('SANTIAGO', 'ANTOFAGASTA', 'CONCEPCIÓN') THEN 8000
          WHEN UPPER(comuna) IN ('VALPARAÍSO', 'LA SERENA', 'TEMUCO', 'PUERTO MONTT', 'IQUIQUE') THEN 6000
          WHEN UPPER(comuna) IN ('PUENTE ALTO', 'MAIPÚ', 'RANCAGUA', 'TALCA', 'VALDIVIA', 'OSORNO') THEN 4000
          WHEN UPPER(comuna) IN ('EL MONTE', 'LAS CONDES', 'PEÑALOLÉN', 'QUILICURA', 'PUDAHUEL') THEN 3000
          WHEN UPPER(comuna) IN ('PROVIDENCIA', 'ÑUÑOA', 'SAN MIGUEL', 'CERRILLOS', 'ESTACIÓN CENTRAL') THEN 2000
          ELSE 1000
      END
      WHERE radio_circunferencia IS NULL OR radio_circunferencia = 1000
    `);
    
    console.log('Valores por defecto actualizados');
    
    // Crear índice para mejorar consultas por radio
    try {
      await query(`CREATE INDEX idx_mapa_info_radio ON mapa_info(radio_circunferencia)`);
      console.log('Índice creado exitosamente');
    } catch (indexError) {
      // El índice puede ya existir, no es crítico
      console.log('Índice ya existe o error al crear:', indexError.message);
    }
    
    // Verificar la estructura actualizada
    const estructura = await query(`
      SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_COMMENT
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_NAME = 'mapa_info' 
      AND TABLE_SCHEMA = DATABASE()
      ORDER BY ORDINAL_POSITION
    `);
    
    await logActivity('database', 'migration', { 
      action: 'add_radio_circunferencia_column',
      table: 'mapa_info'
    });
    
    res.status(200).json({ 
      message: 'Migración completada exitosamente',
      estructura: estructura,
      columnAdded: true
    });
    
  } catch (error) {
    console.error('Error en migración:', error);
    res.status(500).json({ 
      error: 'Error en la migración', 
      details: error.message 
    });
  }
}