// pages/api/servicios/chips/[id].js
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
            await handleGet(req, res, connection, user_id, user_name, ip_address);
        } else if (req.method === 'PUT') {
            await handlePut(req, res, connection, user_id, user_name, ip_address);
        } else {
            res.setHeader('Allow', ['GET', 'PUT']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Chips [id]:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}

// GET - Obtener chip específico
async function handleGet(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { id } = req.query;

        if (!id) {
            return res.status(400).json({ message: 'ID del chip es requerido.' });
        }

        const [chip] = await connection.execute(`
            SELECT 
                c.id,
                c.numero_serie,
                c.estado_individual,
                c.fecha_registro,
                c.fecha_activacion,
                p.nombre_paquete,
                p.propietario_asignado,
                p.estado as estado_paquete
            FROM chips c
            LEFT JOIN paquetes_chips p ON c.paquete_id = p.id
            WHERE c.id = ?
        `, [id]);

        if (chip.length === 0) {
            return res.status(404).json({ message: 'Chip no encontrado.' });
        }

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'read', 'CHIPS', `Consultó chip ID: ${id}`, ip_address);
        }

        return res.status(200).json(chip[0]);
    } catch (error) {
        console.error('Error al obtener chip:', error);
        return res.status(500).json({ message: 'Error al obtener chip.' });
    }
}

// PUT - Actualizar chip específico
async function handlePut(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { id } = req.query;
        const { numero_serie, estado_individual, paquete_id } = req.body;

        // Validaciones básicas
        if (!id) {
            return res.status(400).json({ message: 'ID del chip es requerido.' });
        }

        if (!numero_serie) {
            return res.status(400).json({ message: 'Número de serie es requerido.' });
        }

        if (estado_individual && !['activo', 'inactivo', 'bloqueado'].includes(estado_individual)) {
            return res.status(400).json({ message: 'Estado individual debe ser "activo", "inactivo" o "bloqueado".' });
        }

        // Verificar que el chip existe
        const [existingChip] = await connection.execute(
            'SELECT * FROM chips WHERE id = ?',
            [id]
        );

        if (existingChip.length === 0) {
            return res.status(404).json({ message: 'Chip no encontrado.' });
        }

        // Verificar si ya existe otro chip con el mismo número de serie (excluyendo el actual)
        const [duplicateChip] = await connection.execute(
            'SELECT id FROM chips WHERE numero_serie = ? AND id != ?',
            [numero_serie, id]
        );

        if (duplicateChip.length > 0) {
            return res.status(409).json({ message: 'Ya existe otro chip con este número de serie.' });
        }

        // Si se especifica un paquete, verificar que existe
        if (paquete_id) {
            const [existingPackage] = await connection.execute(
                'SELECT id FROM paquetes_chips WHERE id = ?',
                [paquete_id]
            );

            if (existingPackage.length === 0) {
                return res.status(404).json({ message: 'Paquete especificado no encontrado.' });
            }
        }

        // Preparar campos para actualizar
        const updateFields = [];
        const updateValues = [];

        if (numero_serie) {
            updateFields.push('numero_serie = ?');
            updateValues.push(numero_serie);
        }

        if (estado_individual) {
            updateFields.push('estado_individual = ?');
            updateValues.push(estado_individual);
            
            // Si se activa el chip, establecer fecha de activación
            if (estado_individual === 'activo' && !existingChip[0].fecha_activacion) {
                updateFields.push('fecha_activacion = NOW()');
            }
        }

        if (paquete_id !== undefined) {
            updateFields.push('paquete_id = ?');
            updateValues.push(paquete_id || null);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({ message: 'No se proporcionaron campos válidos para actualizar.' });
        }

        // Agregar ID al final para la cláusula WHERE
        updateValues.push(id);

        // Actualizar chip
        await connection.execute(
            `UPDATE chips SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'update', 'CHIPS', `Actualizó chip: ${numero_serie}`, ip_address);
        }

        return res.status(200).json({ message: 'Chip actualizado exitosamente.' });
    } catch (error) {
        console.error('Error al actualizar chip:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Ya existe otro chip con este número de serie.' });
        }
        return res.status(500).json({ message: 'Error al actualizar chip.' });
    }
}