// pages/api/admin_clientes/regiones-comunas/[id].js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    const { id } = req.query;
    let connection;
    try {
        connection = await getConnection();

        if (req.method === 'PUT') {
            const { region, comuna, zona, tipo_validacion, estado, latitud, longitud, radio } = req.body;
            if (!region || !comuna) {
                return res.status(400).json({ message: 'La región y la comuna son obligatorias.' });
            }
            
            // Validar coordenadas si se proporcionan
            if (latitud !== undefined && latitud !== null && latitud !== '') {
                const lat = parseFloat(latitud);
                if (isNaN(lat) || lat < -90 || lat > 90) {
                    return res.status(400).json({ message: 'La latitud debe ser un número válido entre -90 y 90.' });
                }
            }
            
            if (longitud !== undefined && longitud !== null && longitud !== '') {
                const lng = parseFloat(longitud);
                if (isNaN(lng) || lng < -180 || lng > 180) {
                    return res.status(400).json({ message: 'La longitud debe ser un número válido entre -180 y 180.' });
                }
            }
            
            if (radio !== undefined && radio !== null && radio !== '') {
                const r = parseInt(radio);
                if (isNaN(r) || r < 100 || r > 50000) {
                    return res.status(400).json({ message: 'El radio debe ser un número válido entre 100 y 50000 metros.' });
                }
            }
            
            const [result] = await connection.execute(
                'UPDATE Regiones_Comunas SET region = ?, comuna = ?, zona = ?, tipo_validacion = ?, estado = ?, latitud = ?, longitud = ?, radio = ? WHERE id = ?',
                [
                    region, 
                    comuna, 
                    zona || null, 
                    tipo_validacion || null, 
                    estado,
                    latitud && latitud !== '' ? parseFloat(latitud) : null,
                    longitud && longitud !== '' ? parseFloat(longitud) : null,
                    radio && radio !== '' ? parseInt(radio) : null,
                    id
                ]
            );
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Registro no encontrado para actualizar.' });
            }
            return res.status(200).json({ message: 'Registro actualizado exitosamente.' });
        } 
        
        else {
            res.setHeader('Allow', ['PUT']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Regiones y Comunas por ID:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}