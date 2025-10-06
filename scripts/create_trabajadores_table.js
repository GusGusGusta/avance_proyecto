// Script para crear la tabla Trabajadores faltante
// Ejecutar con: node scripts/create_trabajadores_table.js

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

// Función para cargar variables de entorno desde .env
function loadEnvVars() {
    const envPath = path.join(__dirname, '..', '.env.local');
    const env = {};
    
    try {
        if (fs.existsSync(envPath)) {
            const envContent = fs.readFileSync(envPath, 'utf8');
            envContent.split('\n').forEach(line => {
                const [key, value] = line.split('=');
                if (key && value) {
                    env[key.trim()] = value.trim().replace(/["']/g, '');
                }
            });
        }
    } catch (error) {
        console.log('No se pudo cargar .env.local, usando valores por defecto');
    }
    
    return env;
}

const envVars = loadEnvVars();

async function createTrabajadoresTable() {
    let connection;
    
    try {
        // Crear conexión usando las mismas variables de entorno que la app
        connection = await mysql.createConnection({
            host: envVars.DB_HOST || 'localhost',
            user: envVars.DB_USER || 'root',
            password: envVars.DB_PASSWORD || '',
            database: envVars.DB_NAME || 'digisale_digi_v2',
        });
        
        console.log('✅ Conectado a la base de datos');
        
        // Verificar si la tabla ya existe
        const [tables] = await connection.execute(
            "SHOW TABLES LIKE 'Trabajadores'"
        );
        
        if (tables.length > 0) {
            console.log('⚠️  La tabla Trabajadores ya existe');
            return;
        }
        
        console.log('🔨 Creando tabla Trabajadores...');
        
        // Crear la tabla Trabajadores
        await connection.execute(`
            CREATE TABLE \`Trabajadores\` (
              \`id\` int(11) NOT NULL AUTO_INCREMENT,
              \`rut\` varchar(20) NOT NULL,
              \`nombre\` varchar(255) NOT NULL,
              \`email\` varchar(255) DEFAULT NULL,
              \`contacto\` varchar(20) DEFAULT NULL,
              \`region\` varchar(255) DEFAULT NULL,
              \`comuna\` varchar(255) DEFAULT NULL,
              \`cargo\` enum('conserje','administrador','mayordomo') NOT NULL DEFAULT 'conserje',
              \`estado\` tinyint(1) NOT NULL DEFAULT 1,
              \`fecha_creacion\` timestamp NOT NULL DEFAULT current_timestamp(),
              PRIMARY KEY (\`id\`),
              UNIQUE KEY \`rut\` (\`rut\`),
              KEY \`idx_estado\` (\`estado\`),
              KEY \`idx_region\` (\`region\`),
              KEY \`idx_comuna\` (\`comuna\`),
              KEY \`idx_cargo\` (\`cargo\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
        `);
        
        console.log('✅ Tabla Trabajadores creada exitosamente');
        
        // Insertar datos de ejemplo
        console.log('📝 Insertando datos de ejemplo...');
        
        await connection.execute(`
            INSERT IGNORE INTO \`Trabajadores\` (\`rut\`, \`nombre\`, \`email\`, \`contacto\`, \`region\`, \`comuna\`, \`cargo\`, \`estado\`) VALUES
            ('12345678-9', 'JUAN PÉREZ', 'juan.perez@ejemplo.cl', '987654321', 'Región Metropolitana de Santiago', 'Santiago', 'conserje', 1),
            ('98765432-1', 'MARÍA GONZÁLEZ', 'maria.gonzalez@ejemplo.cl', '912345678', 'Región Metropolitana de Santiago', 'Las Condes', 'administrador', 1),
            ('11111111-1', 'CARLOS RODRÍGUEZ', 'carlos.rodriguez@ejemplo.cl', '956789123', 'Región de Valparaíso', 'Valparaíso', 'mayordomo', 1)
        `);
        
        // Verificar que se insertaron los datos
        const [rows] = await connection.execute('SELECT COUNT(*) as total FROM Trabajadores');
        console.log(`✅ Datos insertados. Total trabajadores: ${rows[0].total}`);
        
        console.log('🎉 Migración completada exitosamente');
        
    } catch (error) {
        console.error('❌ Error durante la migración:', error.message);
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
            console.log('🔌 Conexión cerrada');
        }
    }
}

// Ejecutar la migración
createTabla();

async function createTabla() {
    await createTrabajadoresTable();
}