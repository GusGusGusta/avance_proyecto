// pages/api/admin/user-andes/[id].js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    const { id } = req.query;
    let connection;
    try {
        connection = await getConnection();

        if (req.method === 'PUT') {
            const { rut, nombre, user_ce, pass_ce, equipo_ce_nombre, cargo_ce, observacion, estado } = req.body;
            if (!rut || !nombre) {
                return res.status(400).json({ message: 'RUT y Nombre son obligatorios.' });
            }
            const [result] = await connection.execute(
                'UPDATE User_Andes SET rut = ?, nombre = ?, user_ce = ?, pass_ce = ?, equipo_ce_nombre = ?, cargo_ce = ?, observacion = ?, estado = ? WHERE id = ?',
                [rut, nombre, user_ce, pass_ce, equipo_ce_nombre, cargo_ce, observacion, estado, id]
            );
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Usuario Andes no encontrado para actualizar.' });
            }
            return res.status(200).json({ message: 'Usuario Andes actualizado exitosamente.' });
        } 
        
        else {
            res.setHeader('Allow', ['PUT']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de User_Andes por ID:', error);
         if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El RUT de este usuario ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}