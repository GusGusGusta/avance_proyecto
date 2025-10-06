// pages/api/servicios/paquetes/index.js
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
        } else if (req.method === 'POST') {
            await handlePost(req, res, connection, user_id, user_name, ip_address);
        } else if (req.method === 'PUT') {
            await handlePut(req, res, connection, user_id, user_name, ip_address);
        } else if (req.method === 'DELETE') {
            await handleDelete(req, res, connection, user_id, user_name, ip_address);
        } else {
            res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Paquetes:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}

// GET - Obtener todos los paquetes
async function handleGet(req, res, connection, user_id, user_name, ip_address) {
    try {
        const [paquetes] = await connection.execute(`
            SELECT 
                cp.*,
                COUNT(c.id) as total_chips,
                COUNT(CASE WHEN c.estado_individual = 'ACTIVO' THEN 1 END) as chips_activos,
                COUNT(CASE WHEN c.estado_individual = 'ASIGNADO' THEN 1 END) as chips_asignados,
                COUNT(CASE WHEN c.estado_individual = 'PROCESANDO' THEN 1 END) as chips_procesando,
                COUNT(CASE WHEN c.estado_individual = 'INACTIVO' THEN 1 END) as chips_inactivos
            FROM chip_paquetes cp
            LEFT JOIN chips c ON cp.id = c.id_paquete
            GROUP BY cp.id
            ORDER BY cp.fecha_creacion DESC
        `);

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'READ', 'PAQUETES', 'Consultó lista de paquetes de chips', ip_address);
        }

        return res.status(200).json(paquetes);
    } catch (error) {
        console.error('Error al obtener paquetes:', error);
        return res.status(500).json({ message: 'Error al obtener paquetes.' });
    }
}

// POST - Crear nuevo paquete
async function handlePost(req, res, connection, user_id, user_name, ip_address) {
    try {
        const {
            nombre_paquete,
            propietario_asignado,
            rut_comercio_asignado,
            ejecutivo_digisales,
            direccion_asignacion,
            contacto_asignacion,
            estado
        } = req.body;

        // Validaciones
        if (!nombre_paquete) {
            return res.status(400).json({ error: 'El nombre del paquete es requerido' });
        }

        // Verificar si ya existe un paquete con ese nombre
        const [existingPaquete] = await connection.execute(
            'SELECT id FROM chip_paquetes WHERE nombre_paquete = ?',
            [nombre_paquete]
        );

        if (existingPaquete.length > 0) {
            return res.status(400).json({ error: 'Ya existe un paquete con ese nombre' });
        }

        // Crear el paquete
        const [result] = await connection.execute(`
            INSERT INTO chip_paquetes (
                nombre_paquete,
                propietario_asignado,
                rut_comercio_asignado,
                ejecutivo_digisales,
                direccion_asignacion,
                contacto_asignacion,
                estado,
                fecha_asignacion
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            nombre_paquete,
            propietario_asignado || null,
            rut_comercio_asignado || null,
            ejecutivo_digisales || null,
            direccion_asignacion || null,
            contacto_asignacion || null,
            estado || 'CREADO',
            (propietario_asignado && estado === 'ASIGNADO') ? new Date() : null
        ]);

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'CREATE', 'PAQUETES', `Creó paquete de chips: ${nombre_paquete}`, ip_address);
        }

        return res.status(201).json({ 
            message: 'Paquete creado exitosamente.',
            id: result.insertId
        });
    } catch (error) {
        console.error('Error al crear paquete:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Ya existe un paquete con ese nombre.' });
        } else {
            return res.status(500).json({ message: 'Error interno del servidor.' });
        }
    }
}

// PUT - Actualizar paquete
async function handlePut(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { id } = req.query;
        const {
            nombre_paquete,
            propietario_asignado,
            rut_comercio_asignado,
            ejecutivo_digisales,
            direccion_asignacion,
            contacto_asignacion,
            estado
        } = req.body;

        if (!id) {
            return res.status(400).json({ message: 'ID del paquete es requerido.' });
        }

        // Verificar si el paquete existe
        const [existingPaquete] = await connection.execute(
            'SELECT * FROM chip_paquetes WHERE id = ?',
            [id]
        );

        if (existingPaquete.length === 0) {
            return res.status(404).json({ message: 'Paquete no encontrado.' });
        }

        // Verificar si el nombre ya existe en otro paquete
        if (nombre_paquete) {
            const [duplicateName] = await connection.execute(
                'SELECT id FROM chip_paquetes WHERE nombre_paquete = ? AND id != ?',
                [nombre_paquete, id]
            );

            if (duplicateName.length > 0) {
                return res.status(409).json({ message: 'Ya existe otro paquete con ese nombre.' });
            }
        }

        // Determinar si se debe actualizar fecha_asignacion
        const shouldUpdateFechaAsignacion = 
            (estado === 'ASIGNADO' && existingPaquete[0].estado !== 'ASIGNADO') ||
            (propietario_asignado && !existingPaquete[0].propietario_asignado);

        // Actualizar el paquete
        const [result] = await connection.execute(`
            UPDATE chip_paquetes SET
                nombre_paquete = COALESCE(?, nombre_paquete),
                propietario_asignado = ?,
                rut_comercio_asignado = ?,
                ejecutivo_digisales = ?,
                direccion_asignacion = ?,
                contacto_asignacion = ?,
                estado = COALESCE(?, estado),
                fecha_asignacion = CASE 
                    WHEN ? THEN NOW() 
                    ELSE fecha_asignacion 
                END
            WHERE id = ?
        `, [
            nombre_paquete,
            propietario_asignado,
            rut_comercio_asignado,
            ejecutivo_digisales,
            direccion_asignacion,
            contacto_asignacion,
            estado,
            shouldUpdateFechaAsignacion,
            id
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Paquete no encontrado para actualizar.' });
        }

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'UPDATE', 'PAQUETES', `Actualizó paquete de chips ID: ${id}`, ip_address);
        }

        return res.status(200).json({ message: 'Paquete actualizado exitosamente.' });
    } catch (error) {
        console.error('Error al actualizar paquete:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    }
}

// DELETE - Eliminar paquete
async function handleDelete(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { id } = req.query;

        if (!id) {
            return res.status(400).json({ message: 'ID del paquete es requerido.' });
        }

        // Verificar si el paquete existe
        const [existingPaquete] = await connection.execute(
            'SELECT nombre_paquete FROM chip_paquetes WHERE id = ?',
            [id]
        );

        if (existingPaquete.length === 0) {
            return res.status(404).json({ message: 'Paquete no encontrado.' });
        }

        // Verificar si hay chips asociados
        const [associatedChips] = await connection.execute(
            'SELECT COUNT(*) as count FROM chips WHERE id_paquete = ?',
            [id]
        );

        if (associatedChips[0].count > 0) {
            return res.status(400).json({ 
                message: `No se puede eliminar el paquete porque tiene ${associatedChips[0].count} chips asociados.` 
            });
        }

        // Eliminar el paquete
        await connection.execute('DELETE FROM chip_paquetes WHERE id = ?', [id]);

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'DELETE', 'PAQUETES', `Eliminó paquete de chips: ${existingPaquete[0].nombre_paquete}`, ip_address);
        }

        return res.status(200).json({ message: 'Paquete eliminado exitosamente.' });
    } catch (error) {
        console.error('Error al eliminar paquete:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    }
}



