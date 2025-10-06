import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { promisify } from 'util';
import jwt from 'jsonwebtoken';
import { logActivity } from '../../../../../lib/logger.js';

const writeFile = promisify(fs.writeFile);
const mkdir = promisify(fs.mkdir);

// Configuración de multer para almacenamiento en memoria
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB máximo
    },
    fileFilter: (req, file, cb) => {
        // Validar tipos de archivo permitidos
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Tipo de archivo no permitido. Solo se permiten imágenes (JPEG, PNG, GIF, WebP).'), false);
        }
    }
});

// Función para generar nombre único de archivo
function generateUniqueFilename(originalName) {
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 15);
    const extension = path.extname(originalName).toLowerCase();
    return `canal_${timestamp}_${randomString}${extension}`;
}

// Función para asegurar que el directorio existe
async function ensureDirectoryExists(dirPath) {
    try {
        await mkdir(dirPath, { recursive: true });
    } catch (error) {
        if (error.code !== 'EEXIST') {
            throw error;
        }
    }
}

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido' });
    }

    try {
        // Verificar autenticación
        const token = req.cookies.authToken;
        if (!token) {
            return res.status(401).json({ error: 'Token no proporcionado' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const { userId: user_id, userName: user_name } = decoded;
        const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

        // Procesar la subida de archivo usando multer
        const uploadSingle = upload.single('imagen');
        
        await new Promise((resolve, reject) => {
            uploadSingle(req, res, (err) => {
                if (err) {
                    reject(err);
                } else {
                    resolve();
                }
            });
        });

        if (!req.file) {
            return res.status(400).json({ error: 'No se ha proporcionado ningún archivo' });
        }

        // Generar nombre único para el archivo
        const uniqueFilename = generateUniqueFilename(req.file.originalname);
        
        // Definir rutas
        const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'canales');
        const filePath = path.join(uploadsDir, uniqueFilename);
        const publicUrl = `/uploads/canales/${uniqueFilename}`;

        // Asegurar que el directorio existe
        await ensureDirectoryExists(uploadsDir);

        // Guardar el archivo
        await writeFile(filePath, req.file.buffer);

        // Log de la actividad
        await logActivity(
          user_id,
          user_name,
          'create',
          'CANALES',
          `Imagen subida: ${uniqueFilename}`,
          ip_address
        );

        res.status(200).json({
            success: true,
            message: 'Imagen subida exitosamente',
            data: {
                filename: uniqueFilename,
                url: publicUrl,
                originalName: req.file.originalname,
                size: req.file.size,
                mimetype: req.file.mimetype
            }
        });

    } catch (error) {
        console.error('Error al subir imagen:', error);
        
        if (error.message.includes('Tipo de archivo no permitido')) {
            return res.status(400).json({ error: error.message });
        }
        
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'El archivo es demasiado grande. Máximo 5MB permitido.' });
        }

        res.status(500).json({ 
            error: 'Error interno del servidor al subir la imagen',
            details: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
}

// Configuración para Next.js API routes
export const config = {
    api: {
        bodyParser: false, // Deshabilitamos el bodyParser por defecto para usar multer
    },
};