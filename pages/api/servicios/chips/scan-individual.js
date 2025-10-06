// pages/api/servicios/chips/scan-individual.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ message: 'Método no permitido' });
    }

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
        const { chipSerie } = req.body;

        if (!chipSerie) {
            return res.status(400).json({
                success: false,
                message: 'Serie del chip es requerida'
            });
        }

        // Verificar si el chip existe
        const [existingChip] = await connection.execute(`
            SELECT 
                c.id,
                c.serie,
                c.estado_individual,
                cp.nombre_paquete
            FROM chips c
            LEFT JOIN chip_paquetes cp ON c.id_paquete = cp.id
            WHERE c.serie = ?
        `, [chipSerie]);

        if (existingChip.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Chip no encontrado en el sistema'
            });
        }

        const chip = existingChip[0];

        // Actualizar el estado del chip a INACTIVO
        await connection.execute(`
            UPDATE chips 
            SET estado_individual = 'INACTIVO'
            WHERE id = ?
        `, [chip.id]);

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(
                user_id,
                user_name,
                'UPDATE',
                'CHIPS',
                `Chip escaneado individualmente: ${chipSerie} - Estado cambiado a INACTIVO`,
                ip_address
            );
        }

        return res.status(200).json({
            success: true,
            message: 'Chip escaneado exitosamente',
            chip: {
                id: chip.id,
                serie: chip.serie,
                estadoAnterior: chip.estado_individual,
                estadoActual: 'INACTIVO',
                paquete: chip.nombre_paquete
            }
        });
    } catch (error) {
        console.error('Error al escanear chip individual:', error);
        return res.status(500).json({
            success: false,
            message: 'Error interno del servidor'
        });
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}



