// Script para probar la conexión a MySQL
// Ejecutar con: node scripts/test_connection.js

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

async function testConnection() {
    console.log('🔄 Probando conexión a MySQL...');
    console.log('Configuración:');
    console.log(`  Host: ${envVars.DB_HOST || 'localhost'}`);
    console.log(`  User: ${envVars.DB_USER || 'root'}`);
    console.log(`  Password: ${envVars.DB_PASSWORD ? '[CONFIGURADO]' : '[VACÍO]'}`);
    console.log(`  Database: ${envVars.DB_NAME || 'digisale_digi_v2'}`);
    console.log('');
    
    let connection;
    
    try {
        // Primero intentar conectar sin especificar base de datos
        console.log('🔄 Intentando conectar a MySQL (sin base de datos específica)...');
        connection = await mysql.createConnection({
            host: envVars.DB_HOST || 'localhost',
            user: envVars.DB_USER || 'root',
            password: envVars.DB_PASSWORD || '',
        });
        
        console.log('✅ Conexión a MySQL exitosa');
        
        // Listar bases de datos disponibles
        const [databases] = await connection.execute('SHOW DATABASES');
        console.log('\n📋 Bases de datos disponibles:');
        databases.forEach(db => {
            console.log(`  - ${db.Database}`);
        });
        
        // Verificar si existe la base de datos objetivo
        const dbName = envVars.DB_NAME || 'digisale_digi_v2';
        const dbExists = databases.some(db => db.Database === dbName);
        
        if (dbExists) {
            console.log(`\n✅ La base de datos '${dbName}' existe`);
        } else {
            console.log(`\n❌ La base de datos '${dbName}' NO existe`);
            console.log('🔄 Creando base de datos...');
            
            await connection.execute(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
            console.log(`✅ Base de datos '${dbName}' creada`);
        }
        
        await connection.end();
        
        // Ahora intentar conectar con la base de datos específica
        console.log(`\n🔄 Probando conexión con base de datos '${dbName}'...`);
        connection = await mysql.createConnection({
            host: envVars.DB_HOST || 'localhost',
            user: envVars.DB_USER || 'root',
            password: envVars.DB_PASSWORD || '',
            database: dbName,
        });
        
        console.log('✅ Conexión con base de datos específica exitosa');
        
        // Listar tablas
        const [tables] = await connection.execute('SHOW TABLES');
        console.log('\n📋 Tablas en la base de datos:');
        if (tables.length === 0) {
            console.log('  (No hay tablas)');
        } else {
            tables.forEach(table => {
                console.log(`  - ${Object.values(table)[0]}`);
            });
        }
        
    } catch (error) {
        console.error('❌ Error:', error.message);
        
        if (error.code === 'ECONNREFUSED') {
            console.log('\n💡 Sugerencias:');
            console.log('1. Verifica que MySQL esté ejecutándose');
            console.log('2. En Windows, puedes iniciar MySQL con: net start mysql');
            console.log('3. O usar XAMPP/WAMP si tienes instalado');
        } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
            console.log('\n💡 Sugerencias:');
            console.log('1. Verifica las credenciales en el archivo .env');
            console.log('2. Asegúrate de que el usuario tenga permisos');
        }
        
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

// Ejecutar el script
testConnection().then(() => {
    console.log('\n🎉 Prueba de conexión completada exitosamente');
    process.exit(0);
}).catch(error => {
    console.error('❌ Error en la prueba:', error);
    process.exit(1);
});