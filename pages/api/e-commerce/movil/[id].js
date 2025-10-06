// pages/api/contrataciones/[id].js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
    const { id } = req.query;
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
            const [rows] = await connection.execute(
                `SELECT * FROM contrataciones WHERE id = ?`,
                [id]
            );
            
            if (rows.length === 0) {
                return res.status(404).json({ message: 'Contratación no encontrada.' });
            }
            
            return res.status(200).json(rows[0]);
            
        } else if (req.method === 'PUT') {
            await connection.beginTransaction();
            
            const {
                action, // 'update_data', 'change_status', 'eliminar', 'procesar', 'volver', 'terminar'
                ...updateData
            } = req.body;

            // Obtener datos actuales
            const [currentRows] = await connection.execute(
                'SELECT * FROM contrataciones WHERE id = ?',
                [id]
            );
            
            if (currentRows.length === 0) {
                await connection.rollback();
                return res.status(404).json({ message: 'Contratación no encontrada.' });
            }
            
            const currentData = currentRows[0];
            let newStatus = currentData.estado_solicitud;
            let updateFields = {};
            let observaciones = '';
            let tipoAccion = 'edicion_datos';
            
            if (action === 'eliminar') {
                newStatus = 'eliminada';
                tipoAccion = 'cambio_estado';
                observaciones = 'Contratación eliminada';
            } else if (action === 'procesar') {
                newStatus = 'procesando';
                tipoAccion = 'cambio_estado';
                updateFields.executive_assigned = user_name;
                observaciones = 'Contratación procesada y asignada';
                // También actualizar otros campos si vienen en updateData
                const allowedFields = [
                    'id_solicitud', 'tipo_servicio', 'id_chat', 'plan_solicitado', 
                    'nombre_cliente', 'rut_cliente', 'numero_contacto_cliente', 
                    'email_cliente', 'direccion_cliente', 'ciudad_cliente', 
                    'region_cliente', 'comuna_cliente', 'empresa_cliente', 
                    'monto_pago_cliente', 'fecha_nacimiento_cliente', 'genero_cliente', 
                    'numero_serie_chip', 'mensaje_original', 'fecha_contratacion'
                ];
                
                Object.keys(updateData).forEach(key => {
                    if (key !== 'action' && updateData[key] !== undefined && allowedFields.includes(key)) {
                        updateFields[key] = updateData[key];
                    }
                });
            } else if (action === 'volver') {
                newStatus = 'solicitud_recibida';
                tipoAccion = 'cambio_estado';
                observaciones = 'Contratación devuelta a solicitud recibida';
            } else if (action === 'terminar') {
                newStatus = 'terminada';
                tipoAccion = 'cambio_estado';
                observaciones = 'Contratación terminada';
            } else if (action === 'ofuscar') {
                newStatus = 'ofuscada';
                tipoAccion = 'cambio_estado';
                observaciones = 'Contratación ofuscada';
                // Agregar comentario al mensaje_original si se proporciona
                const comentarioOfuscacion = updateData.comentario || '';
                if (comentarioOfuscacion) {
                    const mensajeActual = currentData.mensaje_original || '';
                    const nuevoMensaje = mensajeActual ? 
                        `${mensajeActual}\n\n[OFUSCACIÓN] ${comentarioOfuscacion}` : 
                        `[OFUSCACIÓN] ${comentarioOfuscacion}`;
                    updateFields.mensaje_original = nuevoMensaje;
                    observaciones = `Contratación ofuscada. Motivo: ${comentarioOfuscacion}`;
                }
            } else if (action === 'update_data') {
                // Solo actualizar datos sin cambiar estado
                const allowedFields = [
                    'id_solicitud', 'tipo_servicio', 'id_chat', 'plan_solicitado', 
                    'nombre_cliente', 'rut_cliente', 'numero_contacto_cliente', 
                    'email_cliente', 'direccion_cliente', 'ciudad_cliente', 
                    'region_cliente', 'comuna_cliente', 'empresa_cliente', 
                    'monto_pago_cliente', 'fecha_nacimiento_cliente', 'genero_cliente', 
                    'numero_serie_chip', 'mensaje_original', 'executive_assigned', 
                    'fecha_contratacion'
                ];
                
                Object.keys(updateData).forEach(key => {
                    if (key !== 'action' && updateData[key] !== undefined && allowedFields.includes(key)) {
                        updateFields[key] = updateData[key];
                    }
                });
                observaciones = 'Datos de contratación actualizados';
            }
            
            // Construir query de actualización
            const fieldsToUpdate = Object.keys(updateFields);
            if (newStatus !== currentData.estado_solicitud) {
                fieldsToUpdate.push('estado_solicitud');
                updateFields.estado_solicitud = newStatus;
            }
            
            if (fieldsToUpdate.length > 0) {
                const setClause = fieldsToUpdate.map(field => `${field} = ?`).join(', ');
                const values = fieldsToUpdate.map(field => updateFields[field]);
                values.push(id);
                
                const [result] = await connection.execute(
                    `UPDATE contrataciones SET ${setClause} WHERE id = ?`,
                    values
                );
                
                if (result.affectedRows === 0) {
                    await connection.rollback();
                    return res.status(404).json({ message: 'Contratación no encontrada para actualizar.' });
                }
            }

            // Registrar en control_contrataciones solo si tenemos un usuario válido
            if (user_id) {
                const controlId = `ctrl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                const cambiosJson = fieldsToUpdate.length > 0 ? JSON.stringify(updateFields) : null;
                
                await connection.execute(
                    `INSERT INTO control_contrataciones (
                        id_control_estado, id_contratacion, id_usuario_accion, nombre_usuario_accion,
                        perfil_usuario_accion, tipo_accion, estado_anterior, estado_nuevo, 
                        cambios_json, observaciones
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        controlId, id, user_id, user_name, 'Usuario', tipoAccion,
                        currentData.estado_solicitud, newStatus, cambiosJson, observaciones
                    ]
                );
            }

            await connection.commit();
            await logActivity(
                user_id,
                user_name,
                'UPDATE_CONTRATACION',
                'CONTRATACIONES',
                `Contratación con ID ${id} actualizada. Acción: ${action}`,
                ip_address
            );

            return res.status(200).json({ message: 'Contratación actualizada exitosamente.' });
            
        } else if (req.method === 'DELETE') {
            await connection.beginTransaction();
            
            // Obtener datos actuales antes de eliminar
            const [currentRows] = await connection.execute(
                'SELECT * FROM contrataciones WHERE id = ?',
                [id]
            );
            
            if (currentRows.length === 0) {
                await connection.rollback();
                return res.status(404).json({ message: 'Contratación no encontrada.' });
            }
            
            const currentData = currentRows[0];
            
            // Cambiar estado a eliminada en lugar de eliminar físicamente
            await connection.execute(
                'UPDATE contrataciones SET estado_solicitud = ? WHERE id = ?',
                ['eliminada', id]
            );
            
            // Registrar en control_contrataciones solo si tenemos un usuario válido
            if (user_id) {
                const controlId = `ctrl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                await connection.execute(
                    `INSERT INTO control_contrataciones (
                        id_control_estado, id_contratacion, id_usuario_accion, nombre_usuario_accion,
                        perfil_usuario_accion, tipo_accion, estado_anterior, estado_nuevo, observaciones
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        controlId, id, user_id, user_name, 'Usuario', 'eliminacion',
                        currentData.estado_solicitud, 'eliminada', 'Contratación eliminada'
                    ]
                );
            }

            await connection.commit();
            await logActivity(
                user_id,
                user_name,
                'DELETE_CONTRATACION',
                'CONTRATACIONES',
                `Contratación con ID ${id} eliminada.`,
                ip_address
            );

            return res.status(200).json({ message: 'Contratación eliminada exitosamente.' });
            
        } else {
            res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error en la API de Contrataciones por ID:', error);
        await logActivity(
            user_id,
            user_name,
            'API_ERROR',
            'CONTRATACIONES',
            `Error en API de contrataciones por ID. Error: ${error.message}`,
            ip_address
        );
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}