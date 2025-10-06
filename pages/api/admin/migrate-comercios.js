// API para ejecutar la migración de comercios
import { query } from '../../../lib/db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  try {
    console.log('Iniciando migración de comercios...');
    
    // Consultas de migración
    const queries = [
      // 1. Agregar nuevos campos a la tabla comercios
      `ALTER TABLE comercios 
       ADD COLUMN IF NOT EXISTS codigo_comercio VARCHAR(50) AFTER nombre_comercio,
       ADD COLUMN IF NOT EXISTS razon_social VARCHAR(255) AFTER direccion,
       ADD COLUMN IF NOT EXISTS giro VARCHAR(255) AFTER razon_social,
       ADD COLUMN IF NOT EXISTS rubro VARCHAR(100) AFTER giro,
       ADD COLUMN IF NOT EXISTS email VARCHAR(255) AFTER rubro,
       ADD COLUMN IF NOT EXISTS telefono_alt VARCHAR(20) AFTER email,
       ADD COLUMN IF NOT EXISTS sitio_web VARCHAR(255) AFTER telefono_alt,
       ADD COLUMN IF NOT EXISTS fecha_inicio DATE AFTER sitio_web,
       ADD COLUMN IF NOT EXISTS notas TEXT AFTER fecha_inicio,
       ADD COLUMN IF NOT EXISTS ejecutivo_digi VARCHAR(100) AFTER estado,
       ADD COLUMN IF NOT EXISTS banco VARCHAR(100) AFTER ejecutivo_digi,
       ADD COLUMN IF NOT EXISTS tipo_cuenta ENUM('corriente', 'ahorro') AFTER banco,
       ADD COLUMN IF NOT EXISTS numero_cuenta VARCHAR(50) AFTER tipo_cuenta,
       ADD COLUMN IF NOT EXISTS nombre_contacto VARCHAR(255) AFTER fecha_actualizacion,
       ADD COLUMN IF NOT EXISTS cargo_contacto VARCHAR(100) AFTER nombre_contacto`,
      
      // 2. Crear índices para optimización
      `CREATE INDEX IF NOT EXISTS idx_comercios_codigo ON comercios(codigo_comercio)`,
      `CREATE INDEX IF NOT EXISTS idx_comercios_email ON comercios(email)`,
      `CREATE INDEX IF NOT EXISTS idx_comercios_ejecutivo ON comercios(ejecutivo_digi)`,
      `CREATE INDEX IF NOT EXISTS idx_comercios_rubro ON comercios(rubro)`,
      
      // 3. Crear tabla para documentos de comercios
      `CREATE TABLE IF NOT EXISTS comercios_documentos (
         id INT PRIMARY KEY AUTO_INCREMENT,
         comercio_id INT NOT NULL,
         nombre_original VARCHAR(255) NOT NULL,
         nombre_guardado VARCHAR(255) NOT NULL,
         ruta_relativa VARCHAR(500) NOT NULL,
         tipo_mime VARCHAR(100) NOT NULL,
         tamano_bytes BIGINT NOT NULL,
         descripcion TEXT,
         creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
         nombre_archivo VARCHAR(255) NOT NULL,
         
         FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE,
         INDEX idx_comercios_documentos_comercio_id (comercio_id),
         INDEX idx_comercios_documentos_creado_en (creado_en DESC)
       )`,
      
      // 4. Actualizar comercios existentes con valores por defecto
      `UPDATE comercios 
       SET 
         codigo_comercio = COALESCE(codigo_comercio, CONCAT('COM', LPAD(id, 4, '0'))),
         estado = COALESCE(estado, 1),
         ejecutivo_digi = COALESCE(ejecutivo_digi, 'SIN ASIGNAR')
       WHERE codigo_comercio IS NULL OR codigo_comercio = ''`
    ];
    
    const results = [];
    
    // Ejecutar cada consulta
    for (let i = 0; i < queries.length; i++) {
      const sql = queries[i];
      console.log(`Ejecutando consulta ${i + 1}/${queries.length}...`);
      
      try {
        const result = await query(sql);
        results.push({
          query: i + 1,
          status: 'success',
          message: `Consulta ${i + 1} ejecutada exitosamente`
        });
        console.log(`✓ Consulta ${i + 1} ejecutada exitosamente`);
      } catch (error) {
        console.error(`✗ Error en consulta ${i + 1}:`, error.message);
        
        // Continuar con las siguientes consultas si es un error menor
        if (error.message.includes('Duplicate column name') || 
            error.message.includes('already exists') ||
            error.message.includes('Duplicate key name')) {
          results.push({
            query: i + 1,
            status: 'skipped',
            message: `Consulta ${i + 1} omitida (ya existe): ${error.message}`
          });
        } else {
          results.push({
            query: i + 1,
            status: 'error',
            message: error.message
          });
          // Para errores críticos, detener la migración
          throw error;
        }
      }
    }
    
    // Verificar que los campos se agregaron correctamente
    console.log('Verificando estructura de tabla comercios...');
    const tableInfo = await query('DESCRIBE comercios');
    
    // Verificar que la tabla comercios_documentos se creó
    console.log('Verificando tabla comercios_documentos...');
    const documentsTable = await query('DESCRIBE comercios_documentos');
    
    console.log('🎉 Migración completada exitosamente!');
    
    res.status(200).json({
      success: true,
      message: 'Migración completada exitosamente',
      results,
      verification: {
        comercios_fields: tableInfo.map(field => field.Field),
        documentos_fields: documentsTable.map(field => field.Field)
      }
    });
    
  } catch (error) {
    console.error('❌ Error durante la migración:', error);
    res.status(500).json({
      success: false,
      error: 'Error durante la migración',
      details: error.message
    });
  }
}