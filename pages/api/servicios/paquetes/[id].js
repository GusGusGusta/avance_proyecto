// pages/api/servicios/paquetes/[id].js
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

        if (req.method === 'PUT') {
            let { nombre_paquete, propietario_asignado, rut_comercio_asignado, ejecutivo_digisales, direccion_asignacion, contacto_asignacion, estado } = req.body;
            
            if (!nombre_paquete) {
                return res.status(400).json({ message: 'Nombre del paquete es obligatorio.' });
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

            const [result] = await connection.execute(
                `UPDATE chip_paquetes SET 
                    nombre_paquete = ?, 
                    propietario_asignado = ?, 
                    rut_comercio_asignado = ?, 
                    ejecutivo_digisales = ?, 
                    direccion_asignacion = ?, 
                    contacto_asignacion = ?, 
                    estado = ?,
                    fecha_asignacion = CASE 
                        WHEN ? THEN NOW() 
                        ELSE fecha_asignacion 
                    END
                 WHERE id = ?`,
                [nombre_paquete, propietario_asignado, rut_comercio_asignado, ejecutivo_digisales, direccion_asignacion, contacto_asignacion, estado, shouldUpdateFechaAsignacion, id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Paquete no encontrado para actualizar.' });
            }
            
            let logDescription = `Paquete actualizado: ${nombre_paquete}.`;
            if (req.body.hasOwnProperty('estado')) {
                 logDescription = `Estado de paquete actualizado a '${estado}' para el paquete: ${nombre_paquete}.`;
            }
            
            if (user_id && user_name) {
                await logActivity(user_id, user_name, 'UPDATE', 'PAQUETES', logDescription, ip_address);
            }

            return res.status(200).json({ message: 'Paquete actualizado exitosamente.' });
        }

        else {
            res.setHeader('Allow', ['PUT']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Paquetes por ID:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El nombre de este paquete ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}