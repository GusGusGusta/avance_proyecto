-- Migración para crear la tabla Trabajadores faltante
-- Base de datos: digisale_digi_v2
-- Fecha: 2025-01-30

USE digisale_digi_v2;

-- Crear tabla Trabajadores
CREATE TABLE IF NOT EXISTS `Trabajadores` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `rut` varchar(20) NOT NULL,
  `nombre` varchar(255) NOT NULL,
  `email` varchar(255) DEFAULT NULL,
  `contacto` varchar(20) DEFAULT NULL,
  `region` varchar(255) DEFAULT NULL,
  `comuna` varchar(255) DEFAULT NULL,
  `cargo` enum('conserje','administrador','mayordomo') NOT NULL DEFAULT 'conserje',
  `estado` tinyint(1) NOT NULL DEFAULT 1,
  `fecha_creacion` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `rut` (`rut`),
  KEY `idx_estado` (`estado`),
  KEY `idx_region` (`region`),
  KEY `idx_comuna` (`comuna`),
  KEY `idx_cargo` (`cargo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Insertar algunos datos de ejemplo (opcional)
INSERT IGNORE INTO `Trabajadores` (`rut`, `nombre`, `email`, `contacto`, `region`, `comuna`, `cargo`, `estado`) VALUES
('12345678-9', 'JUAN PÉREZ', 'juan.perez@ejemplo.cl', '987654321', 'Región Metropolitana de Santiago', 'Santiago', 'conserje', 1),
('98765432-1', 'MARÍA GONZÁLEZ', 'maria.gonzalez@ejemplo.cl', '912345678', 'Región Metropolitana de Santiago', 'Las Condes', 'administrador', 1),
('11111111-1', 'CARLOS RODRÍGUEZ', 'carlos.rodriguez@ejemplo.cl', '956789123', 'Región de Valparaíso', 'Valparaíso', 'mayordomo', 1);

-- Verificar que la tabla se creó correctamente
SELECT 'Tabla Trabajadores creada exitosamente' AS mensaje;
SELECT COUNT(*) AS total_trabajadores FROM Trabajadores;