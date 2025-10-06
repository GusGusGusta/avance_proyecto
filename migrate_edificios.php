<?php
// Script para ejecutar migración de edificios
// Agregar campos latitud y longitud

$host = 'localhost';
$user = 'root';
$password = '';
$database = 'digisale_digi_v2';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$database;charset=utf8", $user, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    echo "Conectado a la base de datos exitosamente.\n";
    
    // Verificar si las columnas ya existen
    $checkColumns = "SHOW COLUMNS FROM Edificios LIKE 'latitud'";
    $result = $pdo->query($checkColumns);
    
    if ($result->rowCount() > 0) {
        echo "Las columnas de coordenadas ya existen en la tabla Edificios.\n";
    } else {
        // Agregar columnas de coordenadas
        $sql1 = "ALTER TABLE Edificios 
                 ADD COLUMN latitud DECIMAL(10,8) NULL COMMENT 'Coordenada de latitud',
                 ADD COLUMN longitud DECIMAL(11,8) NULL COMMENT 'Coordenada de longitud'";
        
        $pdo->exec($sql1);
        echo "Columnas latitud y longitud agregadas exitosamente.\n";
        
        // Crear índices
        $sql2 = "CREATE INDEX idx_edificios_coordenadas ON Edificios(latitud, longitud)";
        $pdo->exec($sql2);
        echo "Índice de coordenadas creado exitosamente.\n";
        
        $sql3 = "CREATE INDEX idx_edificios_region_comuna ON Edificios(region, comuna)";
        $pdo->exec($sql3);
        echo "Índice de región y comuna creado exitosamente.\n";
        
        // Actualizar comentario de tabla
        $sql4 = "ALTER TABLE Edificios COMMENT = 'Tabla de edificios con información de ubicación y coordenadas geográficas'";
        $pdo->exec($sql4);
        echo "Comentario de tabla actualizado exitosamente.\n";
    }
    
    echo "Migración completada exitosamente.\n";
    
} catch (PDOException $e) {
    echo "Error: " . $e->getMessage() . "\n";
    exit(1);
}
?>