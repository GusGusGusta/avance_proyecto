// src/app/(app)/admin/user-andes/page.js
'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit } from 'lucide-react';
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';

export default function UserAndesPage() {
    const [usersAndes, setUsersAndes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        id: null,
        rut: '',
        nombre: '',
        user_ce: '',
        pass_ce: '',
        equipo_ce_nombre: '',
        cargo_ce: '',
        observacion: '',
        estado: true
    });
    const [formMode, setFormMode] = useState('create');

    useEffect(() => {
        fetchUsersAndes();
    }, []);

    const fetchUsersAndes = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/admin/user-andes');
            setUsersAndes(response.data);
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', 'No se pudieron cargar los usuarios de Andes.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (mode, user = null) => {
        setFormMode(mode);
        if (mode === 'edit' && user) {
            setFormData({
                id: user.id,
                rut: user.rut,
                nombre: user.nombre,
                user_ce: user.user_ce || '',
                pass_ce: user.pass_ce || '',
                equipo_ce_nombre: user.equipo_ce_nombre || '',
                cargo_ce: user.cargo_ce || '',
                observacion: user.observacion || '',
                estado: user.estado
            });
        } else {
            setFormData({
                id: null, rut: '', nombre: '', user_ce: '', pass_ce: '',
                equipo_ce_nombre: '', cargo_ce: '', observacion: '', estado: true
            });
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (formMode === 'create') {
                await axios.post('/api/admin/user-andes', formData);
                Swal.fire('¡Éxito!', 'Usuario Andes creado.', 'success');
            } else {
                await axios.put(`/api/admin/user-andes/${formData.id}`, formData);
                Swal.fire('¡Éxito!', 'Usuario Andes actualizado.', 'success');
            }
            fetchUsersAndes();
            handleCloseModal();
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el usuario.', 'error');
        }
    };

    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8"> */}
                <h1 className="text-4xl font-extrabold mb-8 text-gray-900 text-center">Gestión de Usuarios Andes</h1>
                <button
                    onClick={() => handleOpenModal('create')}
                    className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-3 px-6 rounded-xl shadow-md transition duration-300 mb-8"
                >
                    Añadir Nuevo Usuario Andes
                </button>
                <div className="overflow-x-auto bg-white rounded-xl shadow-md"style={{ height: 'calc(90vh - 10rem)' }}>
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-100">
                            <tr>
                                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider rounded-tl-xl">RUT</th>
                                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Nombre</th>
                                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Usuario CE</th>
                                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Estado</th>
                                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider rounded-tr-xl">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {usersAndes.map((user) => (
                                <tr key={user.id} className="hover:bg-gray-50">
                                    <td className="py-3 px-4 text-sm text-gray-800 font-medium">{user.rut}</td>
                                    <td className="py-3 px-4 text-sm text-gray-800">{user.nombre}</td>
                                    <td className="py-3 px-4 text-sm text-gray-800">{user.user_ce}</td>
                                    <td className="py-3 px-4 text-sm">
                                        <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${user.estado ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                            {user.estado ? 'Activo' : 'Inactivo'}
                                        </span>
                                    </td>
                                    <td className="py-3 px-4 text-sm">
                                        <button onClick={() => handleOpenModal('edit', user)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Usuario">
                                            <Edit size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {isModalOpen && (
                    <div className="fixed inset-0 bg-gray-800 bg-opacity-75 flex justify-center items-center z-50 p-4">
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
                            <h2 className="text-3xl font-bold mb-6 text-gray-900">{formMode === 'create' ? 'Añadir Usuario Andes' : 'Editar Usuario Andes'}</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="rut" className="block text-sm font-medium text-gray-700">RUT</label>
                                        <input type="text" name="rut" value={formData.rut} onChange={handleChange} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500"/>
                                    </div>
                                    <div>
                                        <label htmlFor="nombre" className="block text-sm font-medium text-gray-700">Nombre Completo</label>
                                        <input type="text" name="nombre" value={formData.nombre} onChange={handleChange} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500"/>
                                    </div>
                                    <div>
                                        <label htmlFor="user_ce" className="block text-sm font-medium text-gray-700">Usuario CE</label>
                                        <input type="text" name="user_ce" value={formData.user_ce} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500"/>
                                    </div>
                                    <div>
                                        <label htmlFor="pass_ce" className="block text-sm font-medium text-gray-700">Password CE</label>
                                        <input type="text" name="pass_ce" value={formData.pass_ce} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500"/>
                                    </div>
                                    <div>
                                        <label htmlFor="equipo_ce_nombre" className="block text-sm font-medium text-gray-700">Equipo CE</label>
                                        <input type="text" name="equipo_ce_nombre" value={formData.equipo_ce_nombre} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500"/>
                                    </div>
                                    <div>
                                        <label htmlFor="cargo_ce" className="block text-sm font-medium text-gray-700">Cargo CE</label>
                                        <input type="text" name="cargo_ce" value={formData.cargo_ce} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500"/>
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="observacion" className="block text-sm font-medium text-gray-700">Observación</label>
                                    <textarea name="observacion" value={formData.observacion} onChange={handleChange} rows="3" className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500"></textarea>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500" />
                                    <label htmlFor="estado" className="ml-2 block text-sm text-gray-900">Activo</label>
                                </div>
                                <div className="flex justify-end space-x-3 pt-4">
                                    <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-300">Cancelar</button>
                                    <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Guardar</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            {/* </div> */}
        </AuthGuard>
    );
}