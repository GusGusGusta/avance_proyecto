-- Migración para expansión del módulo de comercios
-- Fecha: 2024-01-01
-- Descripción: Agregar campos adicionales a tabla comercios y crear tabla comercios_documentos

-- 1. Agregar nuevos campos a la tabla comercios
ALTER TABLE comercios 
ADD COLUMN codigo_comercio VARCHAR(50) AFTER nombre_comercio,
ADD COLUMN razon_social VARCHAR(255) AFTER direccion,
ADD COLUMN giro VARCHAR(255) AFTER razon_social,
ADD COLUMN rubro VARCHAR(100) AFTER giro,
ADD COLUMN email VARCHAR(255) AFTER rubro,
ADD COLUMN telefono_alt VARCHAR(20) AFTER email,
ADD COLUMN sitio_web VARCHAR(255) AFTER telefono_alt,
ADD COLUMN fecha_inicio DATE AFTER sitio_web,
ADD COLUMN notas TEXT AFTER fecha_inicio,
ADD COLUMN ejecutivo_digi VARCHAR(100) AFTER estado,
ADD COLUMN banco VARCHAR(100) AFTER ejecutivo_digi,
ADD COLUMN tipo_cuenta ENUM('corriente', 'ahorro') AFTER banco,
ADD COLUMN numero_cuenta VARCHAR(50) AFTER tipo_cuenta,
ADD COLUMN nombre_contacto VARCHAR(255) AFTER fecha_actualizacion,
ADD COLUMN cargo_contacto VARCHAR(100) AFTER nombre_contacto;

-- 2. Crear índices para optimización
CREATE INDEX idx_comercios_codigo ON comercios(codigo_comercio);
CREATE INDEX idx_comercios_email ON comercios(email);
CREATE INDEX idx_comercios_ejecutivo ON comercios(ejecutivo_digi);
CREATE INDEX idx_comercios_rubro ON comercios(rubro);

-- 3. Crear tabla para documentos de comercios
CREATE TABLE comercios_documentos (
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
);

-- 4. Actualizar comercios existentes con valores por defecto
UPDATE comercios 
SET 
    codigo_comercio = CONCAT('COM', LPAD(id, 4, '0')),
    estado = COALESCE(estado, 1),
    ejecutivo_digi = 'SIN ASIGNAR'
WHERE codigo_comercio IS NULL;

-- 5. Verificar la migración
SELECT 'Migración completada exitosamente' as resultado;