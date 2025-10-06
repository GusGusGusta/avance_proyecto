// pages/api/registro/activity.js
import { getConnection } from '../../../lib/db';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).json({ message: `Método ${req.method} no permitido.` });
    }

    let connection;
    try {
        const { user_id, user_name, action_type, module, description, ip_address } = req.body;

        if (!action_type || !module || !description) {
            return res.status(400).json({ message: 'action_type, module y description son campos obligatorios.' });
        }

        connection = await getConnection();
        await connection.execute(
            `INSERT INTO RegistroActividades (user_id, user_name, action_type, module, description, ip_address) 
             VALUES (?, ?, ?, ?, ?, ?)`,
            [user_id || null, user_name || null, action_type, module, description, ip_address || null]
        );

        return res.status(201).json({ message: 'Actividad registrada exitosamente.' });
    } catch (error) {
        console.error('Error al registrar la actividad:', error);
        return res.status(500).json({ message: 'Error interno del servidor al registrar la actividad.' });
    } finally {
        // âœ… CORRECCIÃ“N
        if (connection) connection.end();
    }
}


