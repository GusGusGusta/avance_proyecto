// pages/api/admin/equipos-ce/bulk-upsert.js
import { getConnection } from '../../../../lib/db';

// âœ… CONFIGURACIÃ“N PARA ACEPTAR ARCHIVOS GRANDES
// Esto debe estar al principio del archivo, fuera del handler.
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb', // Aumentamos el límite a 10MB
    },
  },
};

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ message: 'Método no permitido' });
    }

    let connection;
    try {
        const { records } = req.body;
        if (!Array.isArray(records) || records.length === 0) {
            return res.status(400).json({ message: 'No se recibieron datos.' });
        }

        connection = await getConnection();
        await connection.beginTransaction();

        const [existingRows] = await connection.execute('SELECT id, rut FROM Equipo_CE WHERE rut IS NOT NULL AND rut != ""');
        const existingRuts = new Map(existingRows.map(row => [row.rut, row.id]));

        const toInsert = [];
        const toUpdate = [];

        records.forEach(rec => {
            // Asegurarse de que el RUT del CSV no esté vacío y exista en la base de datos
            if (rec.RUT && existingRuts.has(rec.RUT)) {
                toUpdate.push({ id: existingRuts.get(rec.RUT), ...rec });
            } else {
                toInsert.push(rec);
            }
        });

        if (toInsert.length > 0) {
            const values = toInsert.map(rec => [
                rec.EQUIPO, rec.RUT, rec.NOMBRE, rec.CUENTA_ANDES, rec.DESC_CARGO, 
                rec.EMPRESA, rec.USUARIO_CE, rec.CLAVE_CE, rec.OBSERVACION, rec.TIPO, true
            ]);
            const query = `INSERT INTO Equipo_CE (equipo, rut, nombre, cuenta_andes, desc_cargo, empresa, usuario_ce, clave_ce, observacion, tipo, estado) VALUES ?`;
            await connection.query(query, [values]);
        }

        if (toUpdate.length > 0) {
            for (const rec of toUpdate) {
                await connection.execute(
                    `UPDATE Equipo_CE SET equipo = ?, nombre = ?, cuenta_andes = ?, desc_cargo = ?, empresa = ?, 
                     usuario_ce = ?, clave_ce = ?, observacion = ?, tipo = ?, estado = TRUE WHERE id = ?`,
                    [
                        rec.EQUIPO, rec.NOMBRE, rec.CUENTA_ANDES, rec.DESC_CARGO, rec.EMPRESA,
                        rec.USUARIO_CE, rec.CLAVE_CE, rec.OBSERVACION, rec.TIPO, rec.id
                    ]
                );
            }
        }
        
        await connection.commit();

        return res.status(201).json({ 
            message: `Carga completada. Se añadieron ${toInsert.length} nuevos registros y se actualizaron ${toUpdate.length}.`
        });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error en la carga masiva:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}



