// pages/api/clientes/comercios/documentos/index.js
import { getConnection } from '../../../../../lib/db';
import { logActivity } from '../../../../../lib/logger';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Configuración de multer para almacenamiento en memoria
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB máximo por archivo
        files: 5 // Máximo 5 archivos
    },
    fileFilter: (req, file, cb) => {
        // Tipos de archivo permitidos
        const allowedTypes = [
            'application/pdf',
            'image/jpeg',
            'image/jpg',
            'image/png',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        ];
        
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Tipo de archivo no permitido'), false);
        }
    }
});

// Función para manejar multer como middleware
function runMiddleware(req, res, fn) {
    return new Promise((resolve, reject) => {
        fn(req, res, (result) => {
            if (result instanceof Error) {
                return reject(result);
            }
            return resolve(result);
        });
    });
}

export default async function handler(req, res) {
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
            const { comercio_id } = req.query;
            
            if (!comercio_id) {
                return res.status(400).json({ message: 'ID del comercio es requerido' });
            }

            const [documentos] = await connection.execute(
                `SELECT id, comercio_id, nombre_archivo, nombre_original, descripcion, 
                        tipo_archivo, tamaño_archivo, fecha_subida, subido_por
                 FROM comercios_documentos 
                 WHERE comercio_id = ? 
                 ORDER BY fecha_subida DESC`,
                [comercio_id]
            );

            return res.status(200).json({ documentos });
        }

        else if (req.method === 'POST') {
            try {
                // Ejecutar middleware de multer
                await runMiddleware(req, res, upload.array('documentos', 5));
                
                const { comercio_id, descripciones } = req.body;
                
                if (!comercio_id) {
                    return res.status(400).json({ message: 'ID del comercio es requerido' });
                }

                if (!req.files || req.files.length === 0) {
                    return res.status(400).json({ message: 'No se han subido archivos' });
                }

                // Verificar que el comercio existe
                const [comercio] = await connection.execute(
                    'SELECT id FROM comercios WHERE id = ?',
                    [comercio_id]
                );

                if (comercio.length === 0) {
                    return res.status(404).json({ message: 'Comercio no encontrado' });
                }

                // Crear directorio si no existe
                const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'comercios', comercio_id.toString());
                if (!fs.existsSync(uploadDir)) {
                    fs.mkdirSync(uploadDir, { recursive: true });
                }

                const documentosSubidos = [];
                const descripcionesArray = Array.isArray(descripciones) ? descripciones : [descripciones];

                for (let i = 0; i < req.files.length; i++) {
                    const file = req.files[i];
                    const descripcion = descripcionesArray[i] || '';
                    
                    // Generar nombre único para el archivo
                    const timestamp = Date.now();
                    const extension = path.extname(file.originalname);
                    const nombreArchivo = `${timestamp}_${i}${extension}`;
                    const rutaArchivo = path.join(uploadDir, nombreArchivo);

                    // Guardar archivo en disco
                    fs.writeFileSync(rutaArchivo, file.buffer);

                    // Insertar registro en base de datos
                    const [result] = await connection.execute(
                        `INSERT INTO comercios_documentos 
                         (comercio_id, nombre_archivo, nombre_original, descripcion, tipo_archivo, tamaño_archivo, subido_por)
                         VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        [
                            comercio_id,
                            nombreArchivo,
                            file.originalname,
                            descripcion,
                            file.mimetype,
                            file.size,
                            user_id
                        ]
                    );

                    documentosSubidos.push({
                        id: result.insertId,
                        nombre_archivo: nombreArchivo,
                        nombre_original: file.originalname,
                        descripcion: descripcion,
                        tipo_archivo: file.mimetype,
                        tamaño_archivo: file.size
                    });
                }

                await logActivity(
                    user_id, 
                    user_name, 
                    'CREATE', 
                    'COMERCIOS_DOCUMENTOS', 
                    `${documentosSubidos.length} documento(s) subido(s) para comercio ID: ${comercio_id}`, 
                    ip_address
                );

                return res.status(201).json({ 
                    message: 'Documentos subidos exitosamente',
                    documentos: documentosSubidos
                });

            } catch (uploadError) {
                console.error('Error en upload:', uploadError);
                if (uploadError.message === 'Tipo de archivo no permitido') {
                    return res.status(400).json({ message: 'Tipo de archivo no permitido' });
                }
                if (uploadError.code === 'LIMIT_FILE_SIZE') {
                    return res.status(400).json({ message: 'Archivo demasiado grande (máximo 10MB)' });
                }
                if (uploadError.code === 'LIMIT_FILE_COUNT') {
                    return res.status(400).json({ message: 'Demasiados archivos (máximo 5)' });
                }
                throw uploadError;
            }
        }

        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido` });
        }

    } catch (error) {
        console.error('Error en API de documentos:', error);
        return res.status(500).json({ message: 'Error interno del servidor' });
    } finally {
        if (connection) connection.end();
    }
}

export const config = {
    api: {
        bodyParser: false, // Desactivar bodyParser para multer
    },
};