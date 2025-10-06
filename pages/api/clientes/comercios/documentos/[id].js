// pages/api/clientes/comercios/documentos/[id].js
import { getConnection } from '../../../../../lib/db';
import { logActivity } from '../../../../../lib/logger';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';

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
            console.error("Error al decodificar token:", error.message);
            return res.status(401).json({ message: 'Token inválido' });
        }
    } else {
        return res.status(401).json({ message: 'Token de autenticación requerido' });
    }

    try {
        connection = await getConnection();

        if (req.method === 'GET') {
            // Descargar documento
            const [documento] = await connection.execute(
                `SELECT comercio_id, nombre_archivo, nombre_original, tipo_archivo 
                 FROM comercios_documentos 
                 WHERE id = ?`,
                [id]
            );

            if (documento.length === 0) {
                return res.status(404).json({ message: 'Documento no encontrado' });
            }

            const doc = documento[0];
            const rutaArchivo = path.join(
                process.cwd(), 
                'public', 
                'uploads', 
                'comercios', 
                doc.comercio_id.toString(), 
                doc.nombre_archivo
            );

            if (!fs.existsSync(rutaArchivo)) {
                return res.status(404).json({ message: 'Archivo no encontrado en el sistema' });
            }

            // Configurar headers para descarga
            res.setHeader('Content-Type', doc.tipo_archivo);
            res.setHeader('Content-Disposition', `attachment; filename="${doc.nombre_original}"`);
            
            // Leer y enviar archivo
            const fileBuffer = fs.readFileSync(rutaArchivo);
            
            await logActivity(
                user_id, 
                user_name, 
                'READ', 
                'COMERCIOS_DOCUMENTOS', 
                `Documento descargado: ${doc.nombre_original}`, 
                ip_address
            );

            return res.send(fileBuffer);
        }

        else if (req.method === 'PUT') {
            // Actualizar descripción del documento
            const { descripcion } = req.body;

            if (!descripcion && descripcion !== '') {
                return res.status(400).json({ message: 'Descripción es requerida' });
            }

            const [result] = await connection.execute(
                `UPDATE comercios_documentos 
                 SET descripcion = ? 
                 WHERE id = ?`,
                [descripcion, id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Documento no encontrado' });
            }

            await logActivity(
                user_id, 
                user_name, 
                'UPDATE', 
                'COMERCIOS_DOCUMENTOS', 
                `Descripción actualizada para documento ID: ${id}`, 
                ip_address
            );

            return res.status(200).json({ message: 'Descripción actualizada exitosamente' });
        }

        else if (req.method === 'DELETE') {
            // Eliminar documento
            const [documento] = await connection.execute(
                `SELECT comercio_id, nombre_archivo, nombre_original 
                 FROM comercios_documentos 
                 WHERE id = ?`,
                [id]
            );

            if (documento.length === 0) {
                return res.status(404).json({ message: 'Documento no encontrado' });
            }

            const doc = documento[0];
            const rutaArchivo = path.join(
                process.cwd(), 
                'public', 
                'uploads', 
                'comercios', 
                doc.comercio_id.toString(), 
                doc.nombre_archivo
            );

            // Eliminar registro de base de datos
            const [result] = await connection.execute(
                'DELETE FROM comercios_documentos WHERE id = ?',
                [id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Documento no encontrado' });
            }

            // Eliminar archivo físico si existe
            if (fs.existsSync(rutaArchivo)) {
                try {
                    fs.unlinkSync(rutaArchivo);
                } catch (fileError) {
                    console.error('Error al eliminar archivo físico:', fileError);
                    // No fallar la operación si no se puede eliminar el archivo físico
                }
            }

            await logActivity(
                user_id, 
                user_name, 
                'DELETE', 
                'COMERCIOS_DOCUMENTOS', 
                `Documento eliminado: ${doc.nombre_original}`, 
                ip_address
            );

            return res.status(200).json({ message: 'Documento eliminado exitosamente' });
        }

        else {
            res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
            return res.status(405).json({ message: `Método ${req.method} no permitido` });
        }

    } catch (error) {
        console.error('Error en API de documento por ID:', error);
        return res.status(500).json({ message: 'Error interno del servidor' });
    } finally {
        if (connection) connection.end();
    }
}