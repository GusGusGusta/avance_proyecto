// Script para ejecutar la migración de comercios
import dotenv from 'dotenv';
import { query } from '../lib/db.js';
import fs from 'fs';
import path from 'path';

// Cargar variables de entorno
dotenv.config();

async function runMigration() {
  try {
    console.log('Iniciando migración de comercios...');
    
    // Leer el archivo SQL de migración
    const migrationPath = path.join(process.cwd(), 'migrations', 'expansion_comercios.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    // Dividir las consultas por punto y coma
    const queries = migrationSQL
      .split(';')
      .map(q => q.trim())
      .filter(q => q.length > 0 && !q.startsWith('--'));
    
    console.log(`Ejecutando ${queries.length} consultas...`);
    
    // Ejecutar cada consulta
    for (let i = 0; i < queries.length; i++) {
      const sql = queries[i];
      if (sql) {
        console.log(`Ejecutando consulta ${i + 1}/${queries.length}...`);
        try {
          await query(sql);
          console.log(`✓ Consulta ${i + 1} ejecutada exitosamente`);
        } catch (error) {
          console.error(`✗ Error en consulta ${i + 1}:`, error.message);
          // Continuar con las siguientes consultas si es un error menor
          if (!error.message.includes('Duplicate column name') && 
              !error.message.includes('Table') && 
              !error.message.includes('already exists')) {
            throw error;
          }
        }
      }
    }
    
    console.log('✓ Migración completada exitosamente');
    
    // Verificar que los campos se agregaron correctamente
    console.log('\nVerificando estructura de tabla comercios...');
    const tableInfo = await query('DESCRIBE comercios');
    console.log('Campos en tabla comercios:', tableInfo.map(field => field.Field));
    
    // Verificar que la tabla comercios_documentos se creó
    console.log('\nVerificando tabla comercios_documentos...');
    const documentsTable = await query('DESCRIBE comercios_documentos');
    console.log('Campos en tabla comercios_documentos:', documentsTable.map(field => field.Field));
    
    console.log('\n🎉 Migración completada y verificada exitosamente!');
    
  } catch (error) {
    console.error('❌ Error durante la migración:', error);
    process.exit(1);
  }
}

// Ejecutar la migración
runMigration();