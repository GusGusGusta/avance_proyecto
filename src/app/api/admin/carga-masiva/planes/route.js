import { NextResponse } from 'next/server';
import { getConnection } from '../../../../../lib/db.js';
import { parse } from 'csv-parse/sync';

export async function POST(request) {
    let connection;
    
    try {
        // Obtener el archivo del FormData
        const formData = await request.formData();
        const file = formData.get('file');
        
        if (!file) {
            return NextResponse.json(
                { success: false, message: 'No se ha proporcionado ningún archivo' },
                { status: 400 }
            );
        }

        // Validar que sea un archivo CSV
        if (!file.name.toLowerCase().endsWith('.csv')) {
            return NextResponse.json(
                { success: false, message: 'El archivo debe ser de tipo CSV (.csv)' },
                { status: 400 }
            );
        }

        // Leer el contenido del archivo
        const fileContent = await file.text();
        console.log('📄 Contenido del archivo CSV:', fileContent.substring(0, 500) + '...');
        
        // Filtrar líneas que empiecen con # (comentarios)
        const lines = fileContent.split('\n').filter(line => 
            line.trim() && !line.trim().startsWith('#')
        );
        console.log('📋 Líneas filtradas:', lines.length, 'líneas');
        console.log('📋 Primeras 3 líneas:', lines.slice(0, 3));
        
        if (lines.length < 2) {
            return NextResponse.json(
                { success: false, message: 'El archivo CSV debe contener al menos una fila de encabezados y una fila de datos' },
                { status: 400 }
            );
        }

        // Parsear el CSV
        let records;
        try {
            // Primero, normalizar las líneas para asegurar que todas tengan el mismo número de columnas
            const headerLine = lines[0];
            const headerColumns = headerLine.split(',').length;
            console.log('📋 Número de columnas en header:', headerColumns);
            
            // Normalizar cada línea de datos para que tenga el mismo número de columnas
            const normalizedLines = lines.map((line, index) => {
                if (index === 0) return line.trim(); // Mantener el header sin cambios pero limpiar espacios
                
                // Limpiar la línea de caracteres de retorno de carro y espacios
                const cleanLine = line.replace(/\r/g, '').trim();
                const columns = cleanLine.split(',').map(col => col.trim());
                console.log(`📋 Línea ${index + 1} tiene ${columns.length} columnas:`, columns);
                
                // Si la línea tiene menos columnas que el header, agregar columnas vacías
                while (columns.length < headerColumns) {
                    columns.push('');
                }
                
                // Si la línea tiene más columnas que el header, truncar
                if (columns.length > headerColumns) {
                    columns.splice(headerColumns);
                }
                
                const normalizedLine = columns.join(',');
                console.log(`📋 Línea ${index + 1} normalizada:`, normalizedLine);
                return normalizedLine;
            });
            
            console.log('📋 Líneas normalizadas:', normalizedLines.slice(0, 3));
            
            records = parse(normalizedLines.join('\n'), {
                columns: true,
                skip_empty_lines: true,
                trim: true,
                relax_column_count: false, // Ahora que normalizamos, no permitir variaciones
                skip_records_with_empty_values: false, // No omitir registros con valores vacíos
                delimiter: ','
            });
            console.log('✅ CSV parseado exitosamente. Registros encontrados:', records.length);
            console.log('📊 Primer registro:', records[0]);
        } catch (parseError) {
            console.error('❌ Error al parsear CSV:', parseError);
            return NextResponse.json(
                { success: false, message: 'Error al parsear el archivo CSV. Verifique el formato.' },
                { status: 400 }
            );
        }

        if (records.length === 0) {
            console.log('⚠️ No se encontraron registros en el CSV');
            return NextResponse.json(
                { success: false, message: 'El archivo CSV no contiene datos válidos' },
                { status: 400 }
            );
        }

        // Mapeo bidireccional: nombres descriptivos, técnicos y de base de datos a nombres reales de la base de datos
        // ACTUALIZADO: Usando los nombres correctos de columnas según la estructura real de la tabla 'planes'
        const columnMapping = {
            // Nombres descriptivos
            'Nombre del Plan': 'nombre_plan',
            'Precio Normal (CLP)': 'precio_normal',
            'Precio Nacional (CLP)': 'precio_nacional',
            'Precio Promocional (CLP)': 'precio_promo',
            'Tipo de Tecnología (ED)': 'ed',
            'Promoción Activa': 'promo_activo',
            'Número de Cuotas': 'cuota',
            'Estado del Plan': 'estado',
            'Proveedor': 'proveedor',
            'Cantidad de Productos': 'cantidad_productos',
            'Tipo de Plan': 'tipo_plan',
            'Plan a Contratar': 'plan_contratar',
            // Nombres técnicos (para compatibilidad)
            'nombre': 'nombre_plan',
            'precio_normal': 'precio_normal',
            'precio_nacional': 'precio_nacional',
            'precio_promo': 'precio_promo',
            'ed': 'ed',
            'promo_activo': 'promo_activo',
            'cuota': 'cuota',
            'estado': 'estado',
            'proveedor': 'proveedor',
            'cantidad_productos': 'cantidad_productos',
            'tipo_plan': 'tipo_plan',
            'plan_contratar': 'plan_contratar',
            // Nombres de base de datos (mapeo directo)
            'nombre_plan': 'nombre_plan',
            'precio_normal': 'precio_normal',
            'precio_nacional': 'precio_nacional',
            'precio_promo': 'precio_promo',
            'ed': 'ed',
            'promo_activo': 'promo_activo',
            'cuota': 'cuota',
            'estado': 'estado',
            'proveedor': 'proveedor',
            'cantidad_productos': 'cantidad_productos',
            'tipo_plan': 'tipo_plan',
            'plan_contratar': 'plan_contratar'
        };

        // Detectar formato del CSV y validar estructura
        const csvColumns = Object.keys(records[0]);
        console.log('🔍 Columnas detectadas en CSV:', csvColumns);
        
        const requiredTechnicalColumns = ['nombre', 'precio_normal', 'precio_nacional', 'precio_promo', 'ed', 'promo_activo', 'cuota', 'estado', 'proveedor', 'cantidad_productos'];
        const requiredDescriptiveColumns = ['Nombre del Plan', 'Precio Normal (CLP)', 'Precio Nacional (CLP)', 'Precio Promocional (CLP)', 'Tipo de Tecnología (ED)', 'Promoción Activa', 'Número de Cuotas', 'Estado del Plan', 'Proveedor', 'Cantidad de Productos'];
        const requiredDatabaseColumns = ['nombre_plan', 'precio_normal', 'precio_nacional', 'precio_promo', 'ed', 'promo_activo', 'cuota', 'estado', 'proveedor', 'cantidad_productos'];
        
        // Verificar si tiene formato técnico
        const hasTechnicalFormat = requiredTechnicalColumns.every(col => csvColumns.includes(col));
        console.log('🔧 Formato técnico detectado:', hasTechnicalFormat);
        
        // Verificar si tiene formato descriptivo
        const hasDescriptiveFormat = requiredDescriptiveColumns.every(col => csvColumns.includes(col));
        console.log('📝 Formato descriptivo detectado:', hasDescriptiveFormat);
        
        // Verificar si tiene formato de base de datos (nombres exactos de columnas)
        const hasDatabaseFormat = requiredDatabaseColumns.every(col => csvColumns.includes(col));
        console.log('🗄️ Formato de base de datos detectado:', hasDatabaseFormat);
        
        if (!hasTechnicalFormat && !hasDescriptiveFormat && !hasDatabaseFormat) {
            // Determinar qué columnas faltan
            const missingTechnical = requiredTechnicalColumns.filter(col => !csvColumns.includes(col));
            const missingDescriptive = requiredDescriptiveColumns.filter(col => !csvColumns.includes(col));
            const missingDatabase = requiredDatabaseColumns.filter(col => !csvColumns.includes(col));
            
            return NextResponse.json(
                { 
                    success: false, 
                    message: `El archivo CSV no tiene el formato correcto. Puede usar nombres técnicos (${missingTechnical.join(', ')}) o nombres descriptivos (${missingDescriptive.join(', ')}) o nombres de base de datos (${missingDatabase.join(', ')})` 
                },
                { status: 400 }
            );
        }

        // Convertir registros usando el mapeo apropiado
        const mappedRecords = records.map(record => {
            const mappedRecord = {};
            Object.keys(record).forEach(key => {
                const technicalName = columnMapping[key];
                if (technicalName) {
                    mappedRecord[technicalName] = record[key];
                }
            });
            return mappedRecord;
        });
        
        console.log('🔄 Registros mapeados:', mappedRecords.length);
        console.log('🔄 Primer registro mapeado:', mappedRecords[0]);

        // Conectar a la base de datos
        console.log('🔌 Intentando conectar a la base de datos...');
        connection = await getConnection();
        console.log('✅ Conexión a la base de datos establecida exitosamente');
        
        // Verificar conexión con una consulta simple
        const [testResult] = await connection.execute('SELECT 1 as test');
        console.log('🧪 Test de conexión:', testResult);
        
        // Iniciar transacción
        await connection.beginTransaction();
        console.log('🔄 Transacción iniciada exitosamente');
        
        // Validar y procesar cada registro
        let totalProcessed = 0;
        let successfulInserts = 0;
        let successfulUpdates = 0;
        let failedInserts = 0;
        const errors = [];

        for (let i = 0; i < mappedRecords.length; i++) {
            const record = mappedRecords[i];
            const rowNumber = i + 2; // +2 porque empezamos desde la fila 2 (después del header)
            
            console.log(`🔍 Procesando registro ${rowNumber}:`, record);
            totalProcessed++;
            
            try {
                // Validaciones básicas
                const validationErrors = validateRecord(record, rowNumber);
                console.log(`✅ Validación registro ${rowNumber}:`, validationErrors.length === 0 ? 'VÁLIDO' : 'INVÁLIDO', validationErrors);
                
                if (validationErrors.length > 0) {
                    console.log(`❌ Registro ${rowNumber} rechazado:`, validationErrors);
                    failedInserts++;
                    errors.push(...validationErrors);
                    continue;
                }

                // Preparar datos para inserción
                const planData = {
                    nombre_plan: record.nombre_plan ? record.nombre_plan.trim() : '',
                    precio_normal: record.precio_normal ? parseInt(record.precio_normal) : 0,
                    precio_nacional: record.precio_nacional && record.precio_nacional.trim() !== '' ? parseInt(record.precio_nacional) : null,
                    precio_promo: record.precio_promo && record.precio_promo.trim() !== '' ? parseInt(record.precio_promo) : null,
                    ed: record.ed && record.ed.trim() !== '' ? record.ed.toLowerCase().trim() : null,
                    promo_activo: record.promo_activo && record.promo_activo.trim() !== '' ? parseInt(record.promo_activo) : 0,
                    cuota: record.cuota && record.cuota.trim() !== '' ? parseInt(record.cuota) : null,
                    estado: record.estado && record.estado.trim() !== '' ? parseInt(record.estado) : 1,
                    proveedor: record.proveedor ? record.proveedor.toLowerCase().trim() : '',
                    cantidad_productos: record.cantidad_productos ? parseInt(record.cantidad_productos) : 0,
                    tipo_plan: record.tipo_plan && record.tipo_plan.trim() !== '' ? record.tipo_plan.trim() : null,
                    plan_contratar: record.plan_contratar && record.plan_contratar.trim() !== '' ? record.plan_contratar.trim() : null
                };

                console.log(`📊 Datos preparados para upsert registro ${rowNumber}:`, planData);
                
                // Verificar si ya existe un plan con el mismo nombre_plan, tipo_plan y proveedor
                const checkQuery = `
                    SELECT id FROM planes 
                    WHERE nombre_plan = ? AND tipo_plan = ? AND proveedor = ?
                `;
                
                const checkValues = [
                    planData.nombre_plan,
                    planData.tipo_plan,
                    planData.proveedor
                ];
                
                console.log(`🔍 Verificando existencia para registro ${rowNumber}:`, checkQuery);
                console.log(`🔍 Valores de verificación:`, checkValues);
                
                const [existingPlans] = await connection.execute(checkQuery, checkValues);
                
                let result;
                if (existingPlans.length > 0) {
                    // El plan existe, actualizar
                    const planId = existingPlans[0].id;
                    console.log(`🔄 Plan existente encontrado con ID ${planId}, actualizando...`);
                    
                    const updateQuery = `
                        UPDATE planes SET 
                            precio_normal = ?, precio_nacional = ?, precio_promo = ?, 
                            ed = ?, promo_activo = ?, cuota = ?, estado = ?, 
                            cantidad_productos = ?, plan_contratar = ?
                        WHERE id = ?
                    `;
                    
                    const updateValues = [
                        planData.precio_normal,
                        planData.precio_nacional,
                        planData.precio_promo,
                        planData.ed,
                        planData.promo_activo,
                        planData.cuota,
                        planData.estado,
                        planData.cantidad_productos,
                        planData.plan_contratar,
                        planId
                    ];
                    
                    console.log(`💾 Ejecutando UPDATE para registro ${rowNumber}:`, updateQuery);
                    console.log(`💾 Valores UPDATE:`, updateValues);
                    
                    [result] = await connection.execute(updateQuery, updateValues);
                    
                    // Verificar que la actualización fue exitosa
                    if (result.affectedRows === 1) {
                        console.log(`✅ Actualización exitosa registro ${rowNumber}. ID actualizado:`, planId);
                        console.log(`📈 Incrementando contador actualizados: ${successfulUpdates} -> ${successfulUpdates + 1}`);
                        successfulUpdates++;
                    } else {
                        console.log(`⚠️ Actualización no confirmada para registro ${rowNumber}. Affected rows:`, result.affectedRows);
                        failedInserts++;
                        errors.push(`Fila ${rowNumber}: La actualización no se confirmó en la base de datos`);
                    }
                } else {
                    // El plan no existe, insertar nuevo
                    console.log(`➕ Plan no existe, insertando nuevo registro...`);
                    
                    const insertQuery = `
                        INSERT INTO planes (
                            nombre_plan, precio_normal, precio_nacional, 
                            precio_promo, ed, promo_activo, cuota, estado, 
                            proveedor, cantidad_productos, tipo_plan, plan_contratar
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `;
                    
                    const insertValues = [
                        planData.nombre_plan,
                        planData.precio_normal,
                        planData.precio_nacional,
                        planData.precio_promo,
                        planData.ed,
                        planData.promo_activo,
                        planData.cuota,
                        planData.estado,
                        planData.proveedor,
                        planData.cantidad_productos,
                        planData.tipo_plan,
                        planData.plan_contratar
                    ];
                    
                    console.log(`💾 Ejecutando INSERT para registro ${rowNumber}:`, insertQuery);
                    console.log(`💾 Valores INSERT:`, insertValues);
                    
                    [result] = await connection.execute(insertQuery, insertValues);
                    
                    // Verificar que la inserción fue exitosa
                    if (result.affectedRows === 1) {
                        console.log(`✅ Inserción exitosa registro ${rowNumber}. ID insertado:`, result.insertId);
                        console.log(`📈 Incrementando contador insertados: ${successfulInserts} -> ${successfulInserts + 1}`);
                        successfulInserts++;
                    } else {
                        console.log(`⚠️ Inserción no confirmada para registro ${rowNumber}. Affected rows:`, result.affectedRows);
                        failedInserts++;
                        errors.push(`Fila ${rowNumber}: La inserción no se confirmó en la base de datos`);
                    }
                }
                
            } catch (error) {
                console.log(`❌ Error en inserción registro ${rowNumber}:`, error.message);
                console.log(`📉 Incrementando contador fallidos: ${failedInserts} -> ${failedInserts + 1}`);
                failedInserts++;
                errors.push(`Fila ${rowNumber}: Error al insertar - ${error.message}`);
            }
        }

        // Crear objeto de resultados final
        const finalResults = {
            total: totalProcessed,
            inserted: successfulInserts,
            updated: successfulUpdates,
            successful: successfulInserts + successfulUpdates,
            failed: failedInserts,
            errors: errors
        };

        // Confirmar transacción
        await connection.commit();
        console.log('✅ Transacción confirmada exitosamente');
        
        console.log('📊 ESTADÍSTICAS FINALES:');
        console.log('📊 Total procesados:', totalProcessed);
        console.log('📊 Insertados:', successfulInserts);
        console.log('📊 Actualizados:', successfulUpdates);
        console.log('📊 Total exitosos:', successfulInserts + successfulUpdates);
        console.log('📊 Con errores:', failedInserts);
        console.log('📊 Objeto final:', finalResults);

        return NextResponse.json({
            success: true,
            message: `Procesamiento completado. ${successfulInserts} registros insertados, ${successfulUpdates} actualizados, ${failedInserts} fallidos.`,
            results: finalResults
        });

    } catch (error) {
        console.error('❌ Error en carga masiva:', error);
        
        // Rollback de la transacción en caso de error
        if (connection) {
            try {
                await connection.rollback();
                console.log('🔄 Transacción revertida debido a error');
            } catch (rollbackError) {
                console.error('❌ Error al revertir transacción:', rollbackError);
            }
        }
        
        return NextResponse.json(
            { 
                success: false, 
                message: 'Error interno del servidor durante la carga masiva',
                error: error.message 
            },
            { status: 500 }
        );
    } finally {
        if (connection) {
            try {
                await connection.end();
                console.log('🔌 Conexión a base de datos cerrada');
            } catch (closeError) {
                console.error('❌ Error al cerrar conexión:', closeError);
            }
        }
    }
}

// Función para validar cada registro
function validateRecord(record, rowNumber) {
    const errors = [];
    
    // Validar campos requeridos
    if (!record.nombre_plan || typeof record.nombre_plan !== 'string' || record.nombre_plan.trim() === '') {
        errors.push(`Fila ${rowNumber}: El campo 'nombre_plan' es requerido`);
    }
    
    if (!record.proveedor || typeof record.proveedor !== 'string' || record.proveedor.trim() === '') {
        errors.push(`Fila ${rowNumber}: El campo 'proveedor' es requerido`);
    }
    
    // Validar precios (deben ser números positivos)
    if (!record.precio_normal || record.precio_normal.trim() === '' || isNaN(parseInt(record.precio_normal)) || parseInt(record.precio_normal) < 0) {
        errors.push(`Fila ${rowNumber}: El campo 'precio_normal' debe ser un número positivo`);
    }
    
    // Validar precio_nacional (opcional)
     if (record.precio_nacional && record.precio_nacional.trim() !== '') {
         const value = parseInt(record.precio_nacional);
         if (isNaN(value) || value < 0) {
             errors.push(`Fila ${rowNumber}: El campo 'precio_nacional' debe ser un número positivo`);
         }
     }
    
    // Validar precio_promo (opcional)
    if (record.precio_promo && record.precio_promo.trim() !== '') {
        const value = parseInt(record.precio_promo);
        if (isNaN(value) || value < 0) {
            errors.push(`Fila ${rowNumber}: El campo 'precio_promo' debe ser un número positivo`);
        }
    }
    
    // Validar campo ED (requerido)
    if (!record.ed || typeof record.ed !== 'string' || record.ed.trim() === '') {
        errors.push(`Fila ${rowNumber}: El campo 'ed' es requerido`);
    } else {
        const validEdValues = ['hfc', 'ftth', 'hcf-ftth'];
        if (!validEdValues.includes(record.ed.toLowerCase().trim())) {
            errors.push(`Fila ${rowNumber}: El campo 'ed' debe ser uno de: ${validEdValues.join(', ')}`);
        }
    }
    
    // Validar cantidad_productos (requerido)
    if (!record.cantidad_productos || record.cantidad_productos.trim() === '' || isNaN(parseInt(record.cantidad_productos)) || parseInt(record.cantidad_productos) < 1) {
        errors.push(`Fila ${rowNumber}: El campo 'cantidad_productos' debe ser un número mayor a 0`);
    }
    
    // Validar campos booleanos/numéricos (opcionales con valores por defecto)
    if (record.promo_activo !== undefined && record.promo_activo !== null && record.promo_activo.toString().trim() !== '') {
        const value = parseInt(record.promo_activo);
        if (isNaN(value) || (value !== 0 && value !== 1)) {
            errors.push(`Fila ${rowNumber}: El campo 'promo_activo' debe ser 0 o 1`);
        }
    }
    
    if (record.estado !== undefined && record.estado !== null && record.estado !== '') {
        const value = parseInt(record.estado);
        if (isNaN(value) || (value !== 0 && value !== 1)) {
            errors.push(`Fila ${rowNumber}: El campo 'estado' debe ser 0 o 1`);
        }
    }
    
    // Validar cuota (opcional - puede ser 0 o vacío)
    if (record.cuota && record.cuota.trim() !== '') {
        const cuota = parseInt(record.cuota);
        if (isNaN(cuota) || cuota < 0) {
            errors.push(`Fila ${rowNumber}: El campo 'cuota' debe ser un número mayor o igual a 0`);
        }
    }
    
    return errors;
}