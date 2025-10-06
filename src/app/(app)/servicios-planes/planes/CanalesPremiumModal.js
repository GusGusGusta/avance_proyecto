'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { X, Edit, Trash2, Upload, Image as ImageIcon } from 'lucide-react';

const CanalesPremiumModal = ({ 
    isOpen, 
    onClose, 
    canalesStreaming, 
    onRefresh,
    editingChannel = null,
    onEditComplete = null 
}) => {
    const [formData, setFormData] = useState({
        nombre_canal: '',
        descripcion: '',
        imagen_url: '',
        estado: 'activo'
    });
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('');
    const [uploading, setUploading] = useState(false);
    const [loading, setLoading] = useState(false);
    const [currentEditingChannel, setCurrentEditingChannel] = useState(null);

    useEffect(() => {
        if (editingChannel) {
            setFormData({
                nombre_canal: editingChannel.nombre_canal || '',
                descripcion: editingChannel.descripcion || '',
                imagen_url: editingChannel.imagen_url || '',
                estado: editingChannel.estado || 'activo'
            });
            setImagePreview(editingChannel.imagen_url || '');
        } else {
            resetForm();
        }
    }, [editingChannel]);

    const resetForm = () => {
        setFormData({
            nombre_canal: '',
            descripcion: '',
            imagen_url: '',
            estado: 'activo'
        });
        setImageFile(null);
        setImagePreview('');
        setCurrentEditingChannel(null);
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            // Validar tipo de archivo
            const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
            if (!allowedTypes.includes(file.type)) {
                Swal.fire('Error', 'Solo se permiten archivos de imagen (JPEG, PNG, GIF, WebP)', 'error');
                return;
            }

            // Validar tamaño (5MB máximo)
            if (file.size > 5 * 1024 * 1024) {
                Swal.fire('Error', 'El archivo es demasiado grande. Máximo 5MB permitido.', 'error');
                return;
            }

            setImageFile(file);
            
            // Crear preview
            const reader = new FileReader();
            reader.onload = (e) => {
                setImagePreview(e.target.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const uploadImage = async () => {
        if (!imageFile) return null;

        setUploading(true);
        try {
            const formDataUpload = new FormData();
            formDataUpload.append('imagen', imageFile);

            const response = await axios.post('/api/servicios/planes/canales/upload', formDataUpload, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            });

            return response.data.data.url;
        } catch (error) {
            console.error('Error al subir imagen:', error);
            throw new Error(error.response?.data?.error || 'Error al subir la imagen');
        } finally {
            setUploading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            let imageUrl = formData.imagen_url;

            // Subir imagen si hay una nueva
            if (imageFile) {
                imageUrl = await uploadImage();
            }

            const submitData = {
                ...formData,
                imagen_url: imageUrl || '/uploads/canales/default-channel.png'
            };

            const isEditing = editingChannel || currentEditingChannel;
            
            if (isEditing) {
                const channelId = editingChannel?.id || currentEditingChannel?.id;
                const response = await axios.put(`/api/servicios/planes/canales?id=${channelId}`, submitData);
                
                if (response.status === 200) {
                    Swal.fire('Éxito', 'Canal actualizado correctamente', 'success');
                    if (onEditComplete) onEditComplete();
                } else {
                    throw new Error('Error en la respuesta del servidor');
                }
            } else {
                const response = await axios.post('/api/servicios/planes/canales', submitData);
                if (response.status === 201 || response.status === 200) {
                    Swal.fire('Éxito', 'Canal creado correctamente', 'success');
                } else {
                    throw new Error('Error en la respuesta del servidor');
                }
            }

            resetForm();
            await onRefresh(); // Asegurar que se actualice la lista
        } catch (error) {
            console.error('Error al guardar canal:', error);
            const errorMessage = error.response?.data?.error || error.message || 'Error al guardar el canal';
            Swal.fire('Error', errorMessage, 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (canal) => {
        setCurrentEditingChannel(canal);
        setFormData({
            nombre_canal: canal.nombre_canal || '',
            descripcion: canal.descripcion || '',
            imagen_url: canal.imagen_url || '',
            estado: canal.estado || 'activo'
        });
        setImagePreview(canal.imagen_url || '');
        setImageFile(null);
    };

    const handleDelete = async (id, nombreCanal) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: `¿Deseas eliminar el canal "${nombreCanal}"?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/servicios/planes/canales?id=${id}`);
                Swal.fire('¡Eliminado!', 'El canal ha sido eliminado.', 'success');
                onRefresh();
            } catch (error) {
                console.error('Error al eliminar canal:', error);
                Swal.fire('Error', 'No se pudo eliminar el canal', 'error');
            }
        }
    };

    if (!isOpen) return null;

    return (
        <div className="select-none fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4" onClick={(e) => {
            if (e.target === e.currentTarget) {
                // onClose();
            }
        }}>
            <div className="bg-white rounded-lg p-4 w-full max-w-5xl max-h-[85vh] relative mx-4 my-4">
                {/* Botón de cierre */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 transition-colors z-10"
                >
                    <X size={24} />
                </button>

                <h2 className="text-2xl font-bold mb-6 text-gray-800 flex items-center gap-2">
                    <ImageIcon className="text-purple-600" size={28} />
                    {(editingChannel || currentEditingChannel) ? 'Editar Canal Premium' : 'Gestión de Canales Premium'}
                </h2>

                {/* Layout de dos columnas */}
                <div className="flex gap-6 h-full">
                    {/* Columna izquierda - Lista de canales */}
                    <div className="w-1/3 bg-gray-50 rounded-lg flex flex-col">
                        <div className="p-2 border-b border-gray-200">
                            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                                <ImageIcon size={16} className="text-purple-600" />
                                Canales Existentes
                            </h3>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto max-h-96">
                            {canalesStreaming.map((canal) => (
                                <div 
                                    key={canal.id} 
                                    className={`flex items-center p-2 border-b border-gray-200 hover:opacity-80 transition-opacity ${
                                        canal.estado === 'activo' 
                                            ? 'bg-green-50 border-green-100' 
                                            : 'bg-red-50 border-red-100'
                                    }`}
                                >
                                    {/* Imagen */}
                                    <div className="w-8 h-8 flex-shrink-0 mr-2">
                                        {canal.imagen_url && canal.imagen_url !== '' ? (
                                            <img
                                                src={canal.imagen_url.startsWith('http') ? canal.imagen_url : `${canal.imagen_url}`}
                                                alt={canal.nombre_canal}
                                                className="w-8 h-8 object-contain rounded border border-gray-200"
                                                onError={(e) => {
                                                    console.log('Error cargando imagen:', canal.imagen_url);
                                                    e.target.style.display = 'none';
                                                    e.target.nextSibling.style.display = 'flex';
                                                }}
                                            />
                                        ) : null}
                                        <div className="w-8 h-8 bg-gray-200 rounded flex items-center justify-center" style={{display: canal.imagen_url && canal.imagen_url !== '' ? 'none' : 'flex'}}>
                                            <ImageIcon size={14} className="text-gray-400" />
                                        </div>
                                    </div>
                                    
                                    {/* Nombre */}
                                    <div className="flex-1 min-w-0 mr-2">
                                        <h4 className="text-xs font-medium text-gray-900 truncate">
                                            {canal.nombre_canal}
                                        </h4>
                                    </div>
                                    
                                    {/* Botones */}
                                    <div className="flex space-x-1">
                                        <button
                                            onClick={() => handleEdit(canal)}
                                            className="text-blue-600 hover:text-blue-800 p-1 rounded hover:bg-blue-100 transition-colors"
                                            title="Editar canal"
                                        >
                                            <Edit size={12} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(canal.id, canal.nombre_canal)}
                                            className="text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-100 transition-colors"
                                            title="Eliminar canal"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                            
                            {canalesStreaming.length === 0 && (
                                <div className="text-center py-8 text-gray-500">
                                    <ImageIcon size={24} className="mx-auto mb-2 text-gray-300" />
                                    <p className="text-xs">No hay canales registrados</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Columna derecha - Formulario */}
                    <div className="w-2/3 overflow-y-auto">
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <h3 className="text-base font-semibold mb-3 text-gray-700">
                                {(editingChannel || currentEditingChannel) ? 'Editar Canal' : 'Agregar Nuevo Canal'}
                            </h3>
                            
                            <form onSubmit={handleSubmit}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Columna izquierda - Datos del canal */}
                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 mb-1">
                                                Nombre del Canal *
                                            </label>
                                            <input
                                                type="text"
                                                value={formData.nombre_canal}
                                                onChange={(e) => setFormData({...formData, nombre_canal: e.target.value})}
                                                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 text-gray-800"
                                                required
                                                placeholder="Ej: Netflix, Disney+, HBO Max"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 mb-1">
                                                Descripción
                                            </label>
                                            <textarea
                                                value={formData.descripcion}
                                                onChange={(e) => setFormData({...formData, descripcion: e.target.value})}
                                                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 text-gray-800"
                                                rows="2"
                                                placeholder="Descripción del canal de streaming..."
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 mb-1">
                                                Estado
                                            </label>
                                            <select
                                                value={formData.estado}
                                                onChange={(e) => setFormData({...formData, estado: e.target.value})}
                                                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 text-gray-800"
                                            >
                                                <option value="activo">Activo</option>
                                                <option value="inactivo">Inactivo</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Columna derecha - Imagen */}
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">
                                        Logo del Canal
                                    </label>
                                    
                                    {/* Preview de imagen */}
                                    <div className="mb-3">
                                        {imagePreview ? (
                                            <div className="relative w-20 h-20 mx-auto">
                                                <img
                                                    src={imagePreview}
                                                    alt="Preview"
                                                    className="w-full h-full object-contain border border-gray-300 rounded bg-white"
                                                    onError={(e) => {
                                                        console.log('Error en preview:', imagePreview);
                                                        e.target.style.display = 'none';
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setImagePreview('');
                                                        setImageFile(null);
                                                        setFormData({...formData, imagen_url: ''});
                                                    }}
                                                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 hover:bg-red-600"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="w-20 h-20 mx-auto border-2 border-dashed border-gray-300 rounded flex items-center justify-center bg-gray-50">
                                                <ImageIcon size={20} className="text-gray-400" />
                                            </div>
                                        )}
                                    </div>

                                    {/* Input de archivo */}
                                    <div className="flex items-center justify-center w-full">
                                        <label className="flex flex-col items-center justify-center w-full h-20 border-2 border-gray-300 border-dashed rounded cursor-pointer bg-gray-50 hover:bg-gray-100">
                                            <div className="flex flex-col items-center justify-center pt-2 pb-2">
                                                <Upload className="w-5 h-5 mb-1 text-gray-500" />
                                                <p className="mb-1 text-xs text-gray-500">
                                                    <span className="font-semibold">Click para subir</span>
                                                </p>
                                                <p className="text-xs text-gray-500">PNG, JPG, GIF (MAX. 5MB)</p>
                                            </div>
                                            <input
                                                type="file"
                                                className="hidden"
                                                accept="image/*"
                                                onChange={handleImageChange}
                                            />
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end space-x-2 mt-4">
                            <button
                                type="button"
                                onClick={() => {
                                    resetForm();
                                    if (onEditComplete) onEditComplete();
                                }}
                                className="px-3 py-1.5 text-xs text-gray-600 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                            >
                                {(editingChannel || currentEditingChannel) ? 'Cancelar Edición' : 'Limpiar'}
                            </button>
                            <button
                                type="submit"
                                disabled={loading || uploading}
                                className="px-4 py-1.5 text-xs bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                            >
                                {(loading || uploading) && (
                                    <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                                )}
                                {(editingChannel || currentEditingChannel) ? 'Actualizar Canal' : 'Crear Canal'}
                            </button>
                                </div>
                            </form>
                        </div>
                        
                        <div className="flex justify-end mt-4">
                            <button
                                onClick={onClose}
                                className="px-4 py-1.5 text-xs text-gray-600 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CanalesPremiumModal;