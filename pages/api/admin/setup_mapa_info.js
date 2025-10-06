import { query } from '../../../lib/db';
import { logActivity } from '../../../lib/logger';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Crear tabla mapa_info
    await query(`
      CREATE TABLE IF NOT EXISTS mapa_info (
        id INT AUTO_INCREMENT PRIMARY KEY,
        comuna VARCHAR(100) NOT NULL,
        region VARCHAR(100) NOT NULL,
        zona_porcentaje VARCHAR(20) NULL,
        tipo_validacion VARCHAR(50) NULL,
        estado ENUM('Activo', 'Inactivo') DEFAULT 'Activo',
        clasificacion VARCHAR(100) NULL,
        num_clientes INT NULL,
        tipos_servicios TEXT NULL,
        latitud DECIMAL(10, 8) NULL,
        longitud DECIMAL(11, 8) NULL,
        observaciones TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_comuna (comuna),
        INDEX idx_region (region),
        INDEX idx_estado (estado),
        UNIQUE KEY unique_comuna_region (comuna, region)
      )
    `);

    // Verificar si ya existen datos
    const existingData = await query('SELECT COUNT(*) as count FROM mapa_info');
    
    if (existingData[0].count === 0) {
      // Insertar datos de ejemplo
      await query(`
        INSERT INTO mapa_info (comuna, region, zona_porcentaje, tipo_validacion, estado, clasificacion, num_clientes, tipos_servicios) VALUES
        ('El Monte', 'Región Metropolitana de Santiago', '75%', 'Validación por Cédula', 'Activo', 'Zona Limitada', 150, 'Internet, Telefonía'),
        ('Santiago', 'Región Metropolitana de Santiago', '95%', 'Validación Facial', 'Activo', 'Zona Óptima', 500, 'Internet, Telefonía, TV'),
        ('Valparaíso', 'Región de Valparaíso', '80%', 'Validación por Cédula', 'Activo', 'Zona Crítica', 200, 'Internet, Telefonía'),
        ('Concepción', 'Región del Biobío', '85%', 'Validación Facial', 'Activo', 'Zona Óptima', 300, 'Internet, Telefonía, TV'),
        ('La Serena', 'Región de Coquimbo', '70%', 'Sin Validación', 'Activo', 'Zona Limitada', 100, 'Internet')
      `);
    }

    console.log('Tabla mapa_info configurada exitosamente');
    res.status(200).json({ 
      message: 'Tabla mapa_info creada exitosamente',
      dataInserted: existingData[0].count === 0
    });
  } catch (error) {
    console.error('Error setting up mapa_info table:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: error.message });
  }
}