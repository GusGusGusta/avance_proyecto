import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
    let connection;
    const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

    const token = req.cookies.authToken;
    let user_id = null;
    let user_name = null;
    
    if (token) {
        try {
            const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
            user_id = decodedToken.userId;
            user_name = decodedToken.userName;
        } catch (error) {
            console.error("Error al decodificar token para registro de actividad:", error.message);
        }
    }

    try {
        connection = await getConnection();

        if (req.method === 'GET') {
            // Obtener el siguiente número de paquete
            const [result] = await connection.execute(`
                SELECT COALESCE(MAX(CAST(SUBSTRING(nombre_paquete, 15) AS UNSIGNED)), 0) + 1 as nextPackageNumber
                FROM chip_paquetes 
                WHERE nombre_paquete LIKE 'digisales_pkg_%'
                AND nombre_paquete REGEXP '^digisales_pkg_[0-9]+$'
            `);
            
            const nextPackageNumber = result[0]?.nextPackageNumber || 1;
            
            return res.status(200).json({
                success: true,
                nextPackageNumber
            });
        } else if (req.method === 'POST') {
            const { action, package: packageData } = req.body;
            
            if (action !== 'createPackage') {
                return res.status(400).json({
                    success: false,
                    message: 'Acción no válida'
                });
            }
            
            const { packageName, chips } = packageData;
            
            if (!packageName || !chips || !Array.isArray(chips) || chips.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Datos del paquete inválidos'
                });
            }
            
            // Verificar que no exista un paquete con el mismo nombre
            const [existingPackage] = await connection.execute(
                'SELECT id FROM chip_paquetes WHERE nombre_paquete = ?',
                [packageName]
            );
            
            if (existingPackage.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Ya existe un paquete con ese nombre'
                });
            }
            
            // Verificar que los chips no estén ya registrados
            const [existingChips] = await connection.execute(
                `SELECT serie FROM chips WHERE serie IN (${chips.map(() => '?').join(',')})`,
                chips
            );
            
            if (existingChips.length > 0) {
                const duplicatedChips = existingChips.map(chip => chip.serie);
                return res.status(400).json({
                    success: false,
                    message: `Los siguientes chips ya están registrados: ${duplicatedChips.join(', ')}`
                });
            }
            
            // Crear el paquete
            const [packageResult] = await connection.execute(
                'INSERT INTO chip_paquetes (nombre_paquete) VALUES (?)',
                [packageName]
            );
            
            const packageId = packageResult.insertId;
            
            // Insertar los chips
            const chipInsertPromises = chips.map(chipSerie => 
                connection.execute(
                    'INSERT INTO chips (serie, id_paquete, estado_individual) VALUES (?, ?, ?)',
                    [chipSerie, packageId, 'INACTIVO']
                )
            );
            
            await Promise.all(chipInsertPromises);
            
            // Registrar actividad
            if (user_id && user_name) {
                await logActivity(
                    user_id,
                    user_name,
                    'CREATE',
                    'CHIPS',
                    `Paquete creado: ${packageName} con ${chips.length} chips`,
                    ip_address
                );
            }
            
            return res.status(200).json({
                success: true,
                message: 'Paquete creado exitosamente',
                packageId,
                packageName,
                chipsCount: chips.length
            });
        } else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Scanner:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}



