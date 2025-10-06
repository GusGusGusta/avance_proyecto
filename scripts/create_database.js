// Script para crear la base de datos digisale_digi_v2
// Ejecutar con: node scripts/create_database.js

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

// Función para cargar variables de entorno desde .env
function loadEnvVars() {
    const envPath = path.join(__dirname, '..', '.env');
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
        console.log('No se pudo cargar .env, usando valores por defecto');
    }
    
    return env;
}

const envVars = loadEnvVars();

async function createDatabase() {
    let connection;
    
    try {
        console.log('🔄 Intentando conectar a MySQL...');
        
        // Crear conexión SIN especificar la base de datos
        connection = await mysql.createConnection({
            host: envVars.DB_HOST || 'localhost',
            user: envVars.DB_USER || 'root',
            password: envVars.DB_PASSWORD || '',
        });
        
        console.log('✅ Conectado a MySQL');
        
        // Crear la base de datos si no existe
        const dbName = envVars.DB_NAME || 'digisale_digi_v2';
        await connection.execute(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
        
        console.log(`✅ Base de datos '${dbName}' creada o ya existe`);
        
        // Verificar que la base de datos existe
        const [databases] = await connection.execute('SHOW DATABASES');
        const dbExists = databases.some(db => db.Database === dbName);
        
        if (dbExists) {
            console.log(`✅ Verificado: La base de datos '${dbName}' existe`);
        } else {
            console.log(`❌ Error: La base de datos '${dbName}' no se pudo crear`);
        }
        
    } catch (error) {
        console.error('❌ Error al crear la base de datos:', error.message);
        
        if (error.code === 'ECONNREFUSED') {
            console.log('\n💡 Sugerencias:');
            console.log('1. Verifica que MySQL esté ejecutándose');
            console.log('2. Verifica la configuración en el archivo .env');
            console.log('3. Verifica las credenciales de acceso');
        }
        
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

// Ejecutar el script
createDatabase().then(() => {
    console.log('\n🎉 Script completado exitosamente');
    process.exit(0);
}).catch(error => {
    console.error('❌ Error en el script:', error);
    process.exit(1);
});