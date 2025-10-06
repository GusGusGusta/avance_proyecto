const mysql = require('mysql2/promise');

async function checkDatabase() {
    try {
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: '',
            database: 'digisale_digi_v2'
        });

        console.log('✓ Conexión a la base de datos exitosa');

        // Verificar tablas relacionadas con comercios
        const [tables] = await connection.execute("SHOW TABLES LIKE 'comercios%'");
        console.log('\nTablas encontradas:', tables);

        // Verificar si existe la tabla comercios_documentos
        const [documentsTable] = await connection.execute("SHOW TABLES LIKE 'comercios_documentos'");
        
        if (documentsTable.length === 0) {
            console.log('\n❌ La tabla comercios_documentos NO existe');
            console.log('Esto está causando el error en la API de comercios');
        } else {
            console.log('\n✓ La tabla comercios_documentos existe');
        }

        // Verificar estructura de la tabla comercios
        const [comerciosStructure] = await connection.execute("DESCRIBE comercios");
        console.log('\nEstructura de la tabla comercios:');
        comerciosStructure.forEach(field => {
            console.log(`- ${field.Field} (${field.Type})`);
        });

        await connection.end();
    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

checkDatabase();