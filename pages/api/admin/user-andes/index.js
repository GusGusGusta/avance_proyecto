// pages/api/admin/user-andes/index.js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    let connection;
    try {
        connection = await getConnection();
        
        if (req.method === 'GET') {
            const [rows] = await connection.execute('SELECT * FROM User_Andes ORDER BY nombre');
            return res.status(200).json(rows);
        } 
        
        else if (req.method === 'POST') {
            const { rut, nombre, user_ce, pass_ce, equipo_ce_nombre, cargo_ce, observacion, estado = true } = req.body;
            if (!rut || !nombre) {
                return res.status(400).json({ message: 'RUT y Nombre son obligatorios.' });
            }
            const [result] = await connection.execute(
                'INSERT INTO User_Andes (rut, nombre, user_ce, pass_ce, equipo_ce_nombre, cargo_ce, observacion, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [rut, nombre, user_ce, pass_ce, equipo_ce_nombre, cargo_ce, observacion, estado]
            );
            return res.status(201).json({ message: 'Usuario Andes creado exitosamente.', id: result.insertId });
        } 
        
        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de User_Andes:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El RUT de este usuario ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}



