// pages/api/admin/perfiles-acceso/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt

export default async function handler(req, res) {
    let connection;
    const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

    let user_id = null;
    let user_name = null;
    if (req.method === 'POST') { // Only need token for POST in this file
        const token = req.cookies.authToken;
        if (token) {
            try {
                const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
                user_id = decodedToken.userId;
                user_name = decodedToken.userName;
            } catch (error) {
                console.error("Error al decodificar token para registro de actividad:", error.message);
            }
        }
    }

    try {
        connection = await getConnection();
        if (req.method === 'GET') {
            const [rows] = await connection.execute(`
                SELECT
                    pa.id,
                    pa.nombre,
                    pa.descripcion,
                    pa.estado,
                    pa.created_at,
                    pa.updated_at,
                    COUNT(pap.permiso_id) as assigned_permissions_count
                FROM Perfil_Acceso pa
                LEFT JOIN Perfil_Acceso_Permisos pap ON pa.id = pap.perfil_acceso_id
                GROUP BY pa.id, pa.nombre, pa.descripcion, pa.estado, pa.created_at, pa.updated_at
                ORDER BY pa.nombre
            `);
            return res.status(200).json(rows);
        }
        else if (req.method === 'POST') {
            const { nombre, descripcion = '', estado = true } = req.body;
            if (!nombre) {
                return res.status(400).json({ message: 'El nombre es obligatorio.' });
            }
            const [result] = await connection.execute(
                'INSERT INTO Perfil_Acceso (nombre, descripcion, estado) VALUES (?, ?, ?)',
                [nombre, descripcion, estado]
            );
            // Log activity for creation
            await logActivity(
                user_id,
                user_name,
                'CREATE',
                'PERFILES_ACCESO',
                `Nuevo perfil de acceso con ID ${result.insertId} y nombre ${nombre} creado.`,
                ip_address
            );
            return res.status(201).json({ message: 'Perfil creado.', id: result.insertId });
        } else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Perfiles de Acceso:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Ya existe un perfil con este nombre.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}


