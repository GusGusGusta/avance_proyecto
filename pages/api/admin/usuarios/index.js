// pages/api/admin/usuarios/index.js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    let connection;
    try {
        connection = await getConnection();
        if (req.method === 'GET') {
            const [rows] = await connection.execute(
                `SELECT 
                    u.id as user_id, u.rut, u.correo, u.estado as user_estado,
                    p.nombres, p.apellidos, p.fecha_ingreso, p.imagen_url, p.estado as perfil_estado,
                    c.nombre as cargo_nombre,
                    pa.nombre as perfil_acceso_nombre
                 FROM Usuarios u
                 JOIN Perfiles p ON u.id = p.user_id
                 LEFT JOIN Cargos c ON p.cargo_ID = c.id
                 LEFT JOIN Perfil_Acceso pa ON p.perfil_acceso_id = pa.id
                 ORDER BY p.nombres, p.apellidos`
            );
            return res.status(200).json(rows);
        } else {
            res.setHeader('Allow', ['GET']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Usuarios/Perfiles:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}


