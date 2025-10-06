// pages/api/upload/index.js
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Asegurarse de que el directorio de subida existe
const uploadDir = path.join(process.cwd(), '/public/uploads/profiles');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configuración de Multer para guardar archivos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Crear un nombre de archivo único para evitar colisiones
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({ storage: storage });

// Deshabilitar el bodyParser de Next.js para que Multer pueda procesar el formulario
export const config = {
  api: {
    bodyParser: false,
  },
};

const handler = (req, res) => {
  upload.single('profileImage')(req, res, (err) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No se ha subido ningún archivo.' });
    }
    // Devolvemos la ruta pública del archivo guardado
    const filePath = `/uploads/profiles/${req.file.filename}`;
    res.status(200).json({ filePath });
  });
};

export default handler;

