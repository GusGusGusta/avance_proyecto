// pages/api/clientes/clientes/[id].js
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
            let { rut, nombre, telefono_contacto, email_contacto, nacimiento, sexo, region, comuna, direccion, numero_casa, depto_oficina_letra, estado } = req.body;
            
            if (!rut || !nombre) {
                return res.status(400).json({ message: 'RUT y Nombre son obligatorios.' });
            }

            const [currentClient] = await connection.execute(
                'SELECT estado FROM Clientes WHERE id = ?',
                [id]
            );

            // ✅ CORRECCIÓN: Solo el nombre debe convertirse a mayúsculas
            if (rut) rut = rut.toUpperCase();
            if (nombre) nombre = nombre.toUpperCase();
            // Todos los demás campos se mantienen en su formato original/minúsculas
            if (email_contacto) email_contacto = email_contacto.toLowerCase();
            // sexo, region, comuna, direccion, numero_casa, depto_oficina_letra se mantienen como vienen

            const [result] = await connection.execute(
                `UPDATE Clientes SET rut = ?, nombre = ?, telefono_contacto = ?, email_contacto = ?, nacimiento = ?, 
                 sexo = ?, region = ?, comuna = ?, direccion = ?, numero_casa = ?, depto_oficina_letra = ?, estado = ? WHERE id = ?`,
                [rut, nombre, telefono_contacto, email_contacto, nacimiento || null, sexo, region, comuna, direccion, numero_casa, depto_oficina_letra, estado, id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Cliente no encontrado para actualizar.' });
            }

            let logDescription = `Cliente con ID ${id} y RUT ${rut} actualizado.`;
            if (currentClient.length > 0 && currentClient[0].estado !== estado) {
                const newStatus = estado ? 'habilitado' : 'deshabilitado';
                logDescription += ` Su estado ha sido cambiado a ${newStatus}.`;
            }

            // ✅ Se llama a logActivity con argumentos separados
            await logActivity(
                user_id,
                user_name,
                'UPDATE',
                'CLIENTES',
                logDescription,
                ip_address
            );

            return res.status(200).json({ message: 'Cliente actualizado exitosamente.' });
        }
        
        else if (req.method === 'DELETE') {
            const [result] = await connection.execute(
                'DELETE FROM Clientes WHERE id = ?',
                [id]
            );
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Cliente no encontrado para eliminar.' });
            }
            // ✅ Se llama a logActivity con argumentos separados
            await logActivity(
                user_id,
                user_name,
                'DELETE',
                'CLIENTES',
                `Cliente con ID ${id} eliminado.`,
                ip_address
            );

            return res.status(200).json({ message: 'Cliente eliminado permanentemente.' });
        }
        
        else {
            res.setHeader('Allow', ['PUT', 'DELETE']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    }
    catch (error) {
        console.error('Error en la API de Clientes por ID:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El RUT de este cliente ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    }
    finally {
        if (connection) connection.end();
    }
}