import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { promisify } from 'util';

const writeFile = promisify(fs.writeFile);
const mkdir = promisify(fs.mkdir);
const unlink = promisify(fs.unlink);

// Configuración de multer para almacenamiento en memoria
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB máximo
    },
    fileFilter: (req, file, cb) => {
        // Validar tipos de archivo permitidos
        const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Tipo de archivo no permitido. Solo se permiten: JPEG, JPG, PNG, PDF, DOC, DOCX'));
        }
    }
});

// Función para generar nombre único de archivo
function generateUniqueFilename(originalName, type) {
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 15);
    const extension = path.extname(originalName).toLowerCase();
    return `${type}_${timestamp}_${randomString}${extension}`;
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

// Deshabilitar el bodyParser de Next.js para que Multer pueda procesar el formulario
export const config = {
    api: {
        bodyParser: false,
    },
};

export default async function handler(req, res) {
    if (req.method === 'POST') {
        // Manejar subida de archivos
        upload.single('document')(req, res, async (err) => {
            if (err) {
                console.error('Error en multer:', err);
                return res.status(400).json({ 
                    success: false, 
                    message: err.message 
                });
            }
            
            if (!req.file) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'No se ha subido ningún archivo' 
                });
            }
            
            try {
                const { type, observation } = req.body;
                
                if (!type) {
                    return res.status(400).json({ 
                        success: false, 
                        message: 'El tipo de documento es obligatorio' 
                    });
                }
                
                // Directorio de destino
                const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'solicitudes');
                
                // Generar nombre único
                const uniqueFilename = generateUniqueFilename(req.file.originalname, type);
                const filePath = path.join(uploadsDir, uniqueFilename);
                const publicUrl = `/uploads/solicitudes/${uniqueFilename}`;
                
                // Asegurar que el directorio existe
                await ensureDirectoryExists(uploadsDir);
                
                // Guardar el archivo
                await writeFile(filePath, req.file.buffer);
                
                console.log(`Archivo guardado: ${filePath}`);
                
                res.status(200).json({
                    success: true,
                    message: 'Archivo subido exitosamente',
                    url: publicUrl,
                    filename: uniqueFilename,
                    originalName: req.file.originalname,
                    size: req.file.size,
                    type: type,
                    observation: observation || ''
                });
                
            } catch (error) {
                console.error('Error al guardar archivo:', error);
                res.status(500).json({ 
                    success: false, 
                    message: 'Error interno del servidor al guardar el archivo' 
                });
            }
        });
        
    } else if (req.method === 'DELETE') {
        // Manejar eliminación de archivos
        try {
            const { filePath } = req.query;
            
            if (!filePath) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Ruta del archivo es obligatoria' 
                });
            }
            
            // Construir ruta completa del archivo
            const fullPath = path.join(process.cwd(), 'public', filePath);
            
            // Verificar que el archivo existe
            if (fs.existsSync(fullPath)) {
                await unlink(fullPath);
                console.log(`Archivo eliminado: ${fullPath}`);
                
                res.status(200).json({
                    success: true,
                    message: 'Archivo eliminado exitosamente'
                });
            } else {
                res.status(404).json({
                    success: false,
                    message: 'Archivo no encontrado'
                });
            }
            
        } catch (error) {
            console.error('Error al eliminar archivo:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Error interno del servidor al eliminar el archivo' 
            });
        }
        
    } else {
        res.setHeader('Allow', ['POST', 'DELETE']);
        res.status(405).json({ 
            success: false, 
            message: `Método ${req.method} no permitido` 
        });
    }
}