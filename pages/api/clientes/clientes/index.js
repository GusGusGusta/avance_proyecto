// pages/api/clientes/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
    let connection;
    const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

    let user_id = null;
    let user_name = null;
    if (req.method === 'POST') {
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
            const [rows] = await connection.execute('SELECT * FROM Clientes ORDER BY nombre');
            return res.status(200).json(rows);
        } 
        
        else if (req.method === 'POST') {
            let { rut, nombre, telefono_contacto, email_contacto, nacimiento, sexo, region, comuna, direccion, numero_casa, depto_oficina_letra, estado = true } = req.body;
            
            if (!rut || !nombre) {
                return res.status(400).json({ message: 'RUT y Nombre son obligatorios.' });
            }

            // ✅ CORRECCIÓN: Solo el nombre debe convertirse a mayúsculas
            if (rut) rut = rut.toUpperCase();
            if (nombre) nombre = nombre.toUpperCase();
            // Todos los demás campos se mantienen en su formato original/minúsculas
            if (email_contacto) email_contacto = email_contacto.toLowerCase();
            // sexo, region, comuna, direccion, numero_casa, depto_oficina_letra se mantienen como vienen
            
            const [result] = await connection.execute(
                `INSERT INTO Clientes (rut, nombre, telefono_contacto, email_contacto, nacimiento, sexo, region, comuna, direccion, numero_casa, depto_oficina_letra, estado) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [rut, nombre, telefono_contacto, email_contacto, nacimiento || null, sexo, region, comuna, direccion, numero_casa, depto_oficina_letra, estado]
            );

            // âœ… Se llama a logActivity con argumentos separados
            await logActivity(
                user_id,
                user_name,
                'CREATE',
                'CLIENTES',
                `Nuevo cliente con ID ${result.insertId} y RUT ${rut} creado.`,
                ip_address
            );

            return res.status(201).json({ message: 'Cliente creado exitosamente.', id: result.insertId });
        } 
        
        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Clientes:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El RUT de este cliente ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}


