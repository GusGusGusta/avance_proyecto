// pages/api/servicios/planes/canales.js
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
        console.error('Error en la API de Canales:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}

// GET - Obtener todos los canales de streaming
async function handleGet(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { estado } = req.query;
        
        let whereClause = '';
        let params = [];
        
        if (estado && ['activo', 'inactivo'].includes(estado)) {
            whereClause = 'WHERE estado = ?';
            params.push(estado);
        }
        
        const [canales] = await connection.execute(`
            SELECT * FROM canales_streaming 
            ${whereClause}
            ORDER BY nombre_canal
        `, params);

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'read', 'CANALES', `Consultó canales de streaming${estado ? ` (${estado})` : ''}`, ip_address);
        }

        return res.status(200).json(canales);
    } catch (error) {
        console.error('Error al obtener canales:', error);
        return res.status(500).json({ message: 'Error al obtener canales de streaming.' });
    }
}

// POST - Crear nuevo canal de streaming
async function handlePost(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { nombre_canal, descripcion, imagen_url, estado } = req.body;

        // Validaciones básicas
        if (!nombre_canal || nombre_canal.trim() === '') {
            return res.status(400).json({ error: 'El nombre del canal es requerido' });
        }

        // Verificar si ya existe un canal con ese nombre
        const [existingCanal] = await connection.execute(
            'SELECT id FROM canales_streaming WHERE nombre_canal = ?',
            [nombre_canal.trim()]
        );

        if (existingCanal.length > 0) {
            return res.status(409).json({ message: 'Ya existe un canal con ese nombre.' });
        }

        // Crear el canal - incluir todos los campos
        const [result] = await connection.execute(
            'INSERT INTO canales_streaming (nombre_canal, descripcion, imagen_url, estado) VALUES (?, ?, ?, ?)',
            [nombre_canal.trim(), descripcion || null, imagen_url || null, estado || 'activo']
        );

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'create', 'CANALES', `Creó canal de streaming: ${nombre_canal}`, ip_address);
        }

        return res.status(201).json({ 
            message: 'Canal de streaming creado exitosamente.',
            id: result.insertId
        });
    } catch (error) {
        console.error('Error al crear canal:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Ya existe un canal con ese nombre.' });
        }
        return res.status(500).json({ message: 'Error al crear canal de streaming.' });
    }
}

// PUT - Actualizar canal de streaming
async function handlePut(req, res, connection, user_id, user_name, ip_address) {
    try {
        // Obtener ID del query o del body
        const id = req.query.id || req.body.id;
        const { nombre_canal, descripcion, imagen_url, estado } = req.body;

        if (!id) {
            return res.status(400).json({ error: 'ID del canal es requerido' });
        }

        // Verificar si el canal existe
        const [existingCanal] = await connection.execute(
            'SELECT nombre_canal FROM canales_streaming WHERE id = ?',
            [id]
        );

        if (existingCanal.length === 0) {
            return res.status(404).json({ message: 'Canal no encontrado.' });
        }

        // Verificar si el nombre ya existe en otro canal
        if (nombre_canal && nombre_canal.trim() !== existingCanal[0].nombre_canal) {
            const [duplicateName] = await connection.execute(
                'SELECT id FROM canales_streaming WHERE nombre_canal = ? AND id != ?',
                [nombre_canal.trim(), id]
            );

            if (duplicateName.length > 0) {
                return res.status(409).json({ message: 'Ya existe otro canal con ese nombre.' });
            }
        }

        // Construir la consulta de actualización - incluir todos los campos
        const updateFields = [];
        const updateValues = [];

        if (nombre_canal !== undefined && nombre_canal.trim() !== '') {
            updateFields.push('nombre_canal = ?');
            updateValues.push(nombre_canal.trim());
        }

        if (descripcion !== undefined) {
            updateFields.push('descripcion = ?');
            updateValues.push(descripcion);
        }

        if (imagen_url !== undefined) {
            updateFields.push('imagen_url = ?');
            updateValues.push(imagen_url);
        }

        if (estado !== undefined && ['activo', 'inactivo'].includes(estado)) {
            updateFields.push('estado = ?');
            updateValues.push(estado);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({ message: 'No se proporcionaron campos válidos para actualizar.' });
        }

        // Agregar el ID al final
        updateValues.push(id);

        // Ejecutar la actualización sin fecha_actualizacion
        const [updateResult] = await connection.execute(
            `UPDATE canales_streaming SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'update', 'CANALES', `Actualizó canal de streaming ID: ${id} (${existingCanal[0].nombre_canal})`, ip_address);
        }

        return res.status(200).json({ message: 'Canal de streaming actualizado exitosamente.' });
    } catch (error) {
        console.error('Error al actualizar canal:', error);
        return res.status(500).json({ message: 'Error al actualizar canal de streaming.' });
    }
}

// DELETE - Eliminar canal de streaming
async function handleDelete(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { id } = req.query;

        if (!id) {
            return res.status(400).json({ error: 'ID del canal es requerido' });
        }

        // Verificar si el canal existe
        const [existingCanal] = await connection.execute(
            'SELECT nombre_canal FROM canales_streaming WHERE id = ?',
            [id]
        );

        if (existingCanal.length === 0) {
            return res.status(404).json({ message: 'Canal no encontrado.' });
        }

        // Aquí podrías agregar verificaciones adicionales, como:
        // - Verificar si hay planes que usan este canal
        // Por ahora, permitimos la eliminación directa

        // Eliminar el canal
        await connection.execute('DELETE FROM canales_streaming WHERE id = ?', [id]);

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'delete', 'CANALES', `Eliminó canal de streaming: ${existingCanal[0].nombre_canal}`, ip_address);
        }

        return res.status(200).json({ message: 'Canal de streaming eliminado exitosamente.' });
    } catch (error) {
        console.error('Error al eliminar canal:', error);
        return res.status(500).json({ message: 'Error al eliminar canal de streaming.' });
    }
}



