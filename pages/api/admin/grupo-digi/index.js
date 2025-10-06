// pages/api/admin/grupo-digi/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt

export default async function handler(req, res) {
    let connection;
    const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    let actingUserId = null;
    let actingUserName = null;

    // Obtener userId y userName del token si está logueado para acciones de POST
    if (req.method === 'POST') {
        const authToken = req.cookies.authToken;
        if (authToken) {
            try {
                const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
                actingUserId = decoded.userId;
                actingUserName = decoded.userName || null;
            } catch (error) {
                console.warn('Token de log inválido:', error);
            }
        }
    }

    try {
        connection = await getConnection();
        
        if (req.method === 'GET') {
            const [rows] = await connection.execute('SELECT id, nombre, estado FROM Grupo_Digi ORDER BY nombre');
            return res.status(200).json(rows);
        } 
        
        else if (req.method === 'POST') {
            const { nombre, estado = true } = req.body;
            if (!nombre) {
                return res.status(400).json({ message: 'El nombre del grupo es obligatorio.' });
            }
            const [result] = await connection.execute(
                'INSERT INTO Grupo_Digi (nombre, estado) VALUES (?, ?)',
                [nombre, estado]
            );
            // Registrar actividad de creación
            await logActivity(
                actingUserId,
                actingUserName,
                'CREATE',
                'GRUPO_DIGI',
                `Grupo Digi "${nombre}" (ID: ${result.insertId}) creado.`,
                ipAddress
            );
            return res.status(201).json({ message: 'Grupo Digi creado exitosamente.', id: result.insertId });
        } 
        
        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Grupo_Digi:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El nombre de este grupo ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}



