'use client';

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Calendar, Plus, Trash2, X, Save, ArrowRight, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { formatRut, validateRut } from '../../../../lib/rutUtils';

const initialFormData = {
    id_solicitud: '',
    tipo_servicio: 'movil',
    id_chat: '',
    plan_solicitado: '',
    nombre_cliente: '',
    rut_cliente: '',
    numero_contacto_cliente: '',
    direccion_cliente: '',
    empresa_cliente: '',
    monto_pago_cliente: '',
    executive_assigned: '',
    fecha_contratacion: '',
    fecha_nacimiento_cliente: '',

    id_estado: '',
    numero_serie_chip: '',
    mensaje_original: '',
    // Campos adicionales del cliente
    email_contacto: '',
    region: '',
    comuna: '',
    sexo: ''
};

const estadosConfig = {
    solicitud_recibida: {
        label: 'Solicitud Recibida',
        color: 'bg-blue-100 border-blue-300 text-blue-800',
        icon: '📋'
    },
    procesando: {
        label: 'Procesando',
        color: 'bg-yellow-100 border-yellow-300 text-yellow-800',
        icon: '⚙️'
    },
    terminada: {
        label: 'Terminada',
        color: 'bg-green-100 border-green-300 text-green-800',
        icon: '✅'
    },
    eliminada: {
        label: 'Eliminada',
        color: 'bg-red-100 border-red-300 text-red-800',
        icon: '🗑️'
    },
    ofuscada: {
        label: 'Ofuscada',
        color: 'bg-gray-100 border-gray-300 text-gray-800',
        icon: '🔒'
    }
};

export default function MovilPage() {
    const { user } = useAuth();
    const [contrataciones, setContrataciones] = useState([]);
    const [stats, setStats] = useState({
        solicitud_recibida: 0,
        procesando: 0,
        terminada: 0,
        eliminada: 0,
        ofuscada: 0,
        total: 0
    });
    const [selectedDate, setSelectedDate] = useState(() => {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    });
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [modalType, setModalType] = useState('create'); // 'create', 'edit', 'view'
    const [selectedContratacion, setSelectedContratacion] = useState(null);
    const [formData, setFormData] = useState(initialFormData);
    const [saving, setSaving] = useState(false);
    const [showHistorial, setShowHistorial] = useState(false);
    const [historialData, setHistorialData] = useState([]);
    const [loadingHistorial, setLoadingHistorial] = useState(false);
    const [currentView, setCurrentView] = useState('solicitud_recibida');



    const [planesList, setPlanesList] = useState([]);

    // Cargar contrataciones
    const fetchContrataciones = useCallback(async () => {
        try {
            setLoading(true);
            const response = await axios.get('/api/e-commerce/movil', {
                params: {
                    fecha: selectedDate,
                    tipo_servicio: 'movil'
                }
            });
            setContrataciones(response.data);
        } catch (error) {
            console.error('Error al cargar contrataciones:', error);
            Swal.fire('Error', 'No se pudieron cargar las contrataciones', 'error');
        } finally {
            setLoading(false);
        }
    }, [selectedDate]);

    // Cargar estadísticas
    const fetchStats = useCallback(async () => {
        try {
            const response = await axios.get('/api/e-commerce/movil/stats', {
                params: {
                    fecha: selectedDate,
                    tipo_servicio: 'movil'
                }
            });
            setStats(response.data);
        } catch (error) {
            console.error('Error al cargar estadísticas:', error);
        }
    }, [selectedDate]);

    // Cargar planes móviles
    const fetchPlanes = useCallback(async () => {
        try {
            const response = await axios.get('/api/servicios/planes');
            const planesMobiles = response.data.filter(plan => plan.tipo_plan === 'movil');
            setPlanesList(planesMobiles);
        } catch (error) {
            console.error('Error al cargar planes:', error);
        }
    }, []);

    // Cargar regiones y comunas
    const fetchRegionesComunas = useCallback(async () => {
        try {
            const response = await axios.get('/api/admin_clientes/regiones-comunas');
            setRegionesComunas(response.data);
            
            // Extraer regiones únicas
            const regionesUnicas = [...new Set(response.data.map(item => item.region))].sort();
            setRegiones(regionesUnicas);
        } catch (error) {
            console.error('Error al cargar regiones y comunas:', error);
        }
    }, []);

    useEffect(() => {
        fetchContrataciones();
        fetchStats();
        fetchRegionesComunas();
        fetchPlanes();
    }, [fetchContrataciones, fetchStats, fetchRegionesComunas, fetchPlanes]);

    // Manejar cambio de fecha
    const handleDateChange = (e) => {
        setSelectedDate(e.target.value);
    };

    // Abrir modal para nueva solicitud
    const handleNewSolicitud = () => {
        setModalType('create');
        setFormData({
            ...initialFormData,
            tipo_servicio: 'movil',
            executive_assigned: user?.userName || '',
            fecha_contratacion: new Date().toISOString().split("T")[0]
        });
        setSelectedContratacion(null);
        setShowModal(true);
    };

    // Abrir modal para ver/editar contratación
    const handleOpenModal = async (contratacion, type) => {
        setModalType(type);
        setSelectedContratacion(contratacion);
        
        let formDataToSet = {
            id_solicitud: contratacion.id_solicitud || '',
            tipo_servicio: contratacion.tipo_servicio || 'movil',
            id_chat: contratacion.id_chat || '',
            plan_solicitado: contratacion.plan_solicitado || '',
            nombre_cliente: contratacion.nombre_cliente || '',
            rut_cliente: contratacion.rut_cliente || '',
            numero_contacto_cliente: contratacion.numero_contacto_cliente || '',
            direccion_cliente: contratacion.direccion_cliente || '',
            empresa_cliente: contratacion.empresa_cliente || '',
            monto_pago_cliente: contratacion.monto_pago_cliente || '',
            executive_assigned: contratacion.executive_assigned || '',
            fecha_contratacion: contratacion.fecha_contratacion ? contratacion.fecha_contratacion.split('T')[0] : '',
            fecha_nacimiento_cliente: contratacion.fecha_nacimiento_cliente ? contratacion.fecha_nacimiento_cliente.split('T')[0] : '',
            sexo: contratacion.sexo || contratacion.genero_cliente || '',
            id_estado: contratacion.id_estado || '',
            numero_serie_chip: contratacion.numero_serie_chip || '',
            mensaje_original: contratacion.mensaje_original || '',
            email_contacto: '',
            region: '',
            comuna: ''
        };
        
        // Si es modo edición, cargar datos completos del cliente
        if (type === 'edit' && contratacion.rut_cliente) {
            try {
                const response = await axios.get(`/api/clientes/clientes/check-rut?rut=${contratacion.rut_cliente}`);
                if (response.data.exists) {
                    const cliente = response.data.cliente;
                    formDataToSet = {
                        ...formDataToSet,
                        email_contacto: cliente.email_contacto || '',
                        region: cliente.region || '',
                        comuna: cliente.comuna || '',
                        sexo: cliente.sexo || formDataToSet.sexo
                    };
                }
            } catch (error) {
                console.error('Error al cargar datos del cliente:', error);
            }
        }
        
        setFormData(formDataToSet);
        setShowModal(true);
    };

    // Cerrar modal
    const handleCloseModal = () => {
        setShowModal(false);
        setSelectedContratacion(null);
        setFormData(initialFormData);
    };

    // Manejar cambios en el formulario
    const handleInputChange = async (e) => {
        const { name, value } = e.target;
        
        // Manejar formateo y validación de RUT
        if (name === 'rut_cliente') {
            const formattedRut = formatRut(value);
            setFormData(prev => ({
                ...prev,
                [name]: formattedRut
            }));
            
            // Validar RUT y buscar cliente automáticamente (solo en modo crear)
            if (formattedRut.length >= 9 && modalType === 'create') {
                const isValidRut = validateRut(formattedRut);
                if (isValidRut) {
                    try {
                        const response = await axios.get(`/api/clientes/clientes/check-rut?rut=${formattedRut}`);
                        if (response.data.exists) {
                            const cliente = response.data.cliente;
                            setFormData(prev => ({
                                ...prev,
                                nombre_cliente: cliente.nombre || '',
                                fecha_nacimiento_cliente: cliente.nacimiento ? cliente.nacimiento.split('T')[0] : '',
                                genero_cliente: cliente.sexo || '',
                                numero_contacto_cliente: cliente.telefono_contacto || '',
                                direccion_cliente: cliente.direccion || '',
                                email_contacto: cliente.email_contacto || '',
                                region: cliente.region || '',
                                comuna: cliente.comuna || '',
                                sexo: cliente.sexo || ''
                            }));
                        }
                    } catch (error) {
                        console.error('Error al buscar cliente:', error);
                    }
                }
            }
        } else {
            setFormData(prev => ({
                ...prev,
                [name]: value
            }));
        }
    };

    // Crear nueva contratación
    const handleCreateContratacion = async () => {
        try {
            setSaving(true);
            
            // Validaciones antes de enviar
            if (!formData.nombre_cliente.trim()) {
                Swal.fire('Error', 'El nombre del cliente es obligatorio', 'error');
                return;
            }
            
            if (!formData.rut_cliente.trim()) {
                Swal.fire('Error', 'El RUT del cliente es obligatorio', 'error');
                return;
            }
            
            if (!validateRut(formData.rut_cliente)) {
                Swal.fire('Error', 'El RUT ingresado no es válido', 'error');
                return;
            }
            
            // Primero crear o actualizar el cliente
            const clienteData = {
                rut: formData.rut_cliente,
                nombre: formData.nombre_cliente,
                telefono_contacto: formData.numero_contacto_cliente,
                email_contacto: formData.email_contacto,
                nacimiento: formData.fecha_nacimiento_cliente,
                sexo: formData.sexo || formData.genero_cliente,
                region: formData.region,
                comuna: formData.comuna,
                direccion: formData.direccion_cliente
            };
            
            await axios.post('/api/clientes/clientes/upsert', clienteData);
            
            // Generar ID de solicitud automáticamente
            const timestamp = Date.now();
            const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
            const generatedId = `MOV-${timestamp}-${randomNum}`;
            
            const dataToSend = {
                ...formData,
                genero_cliente: formData.sexo,
                id_solicitud: generatedId
            };
            
            await axios.post('/api/e-commerce/movil', dataToSend);
            Swal.fire('Éxito', 'Cliente y contratación creados/actualizados exitosamente', 'success');
            handleCloseModal();
            fetchContrataciones();
            fetchStats();
        } catch (error) {
            console.error('Error al crear contratación:', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al crear la contratación', 'error');
        } finally {
            setSaving(false);
        }
    };

    // Cargar historial de control
    const fetchHistorial = async (contratacionId) => {
        try {
            setLoadingHistorial(true);
            const response = await axios.get(`/api/e-commerce/movil/${contratacionId}/historial`);
            setHistorialData(response.data);
        } catch (error) {
            console.error('Error al cargar historial:', error);
            Swal.fire('Error', 'No se pudo cargar el historial', 'error');
        } finally {
            setLoadingHistorial(false);
        }
    };

    // Mostrar historial
    const handleShowHistorial = (contratacion) => {
        setSelectedContratacion(contratacion);
        fetchHistorial(contratacion.id);
        setShowHistorial(true);
    };

    // Manejar acciones de contratación
    const handleContratacionAction = async (action) => {
        try {
            // Si es eliminar, pedir confirmación
            if (action === 'eliminar') {
                const result = await Swal.fire({
                    title: '¿Estás seguro?',
                    text: 'Esta acción eliminará la contratación. ¿Deseas continuar?',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    cancelButtonColor: '#3085d6',
                    confirmButtonText: 'Sí, eliminar',
                    cancelButtonText: 'Cancelar'
                });
                
                if (!result.isConfirmed) {
                    return;
                }
            }
            
            setSaving(true);
            await axios.put(`/api/e-commerce/movil/${selectedContratacion.id}`, {
                action,
                ...formData
            });
            
            let message = '';
            switch (action) {
                case 'eliminar':
                    message = 'Contratación eliminada exitosamente';
                    break;
                case 'procesar':
                    message = 'Contratación procesada exitosamente';
                    break;
                case 'volver':
                    message = 'Contratación devuelta a solicitud recibida';
                    break;
                case 'terminar':
                    message = 'Contratación terminada exitosamente';
                    break;
                case 'ofuscar':
                    message = 'Contratación ofuscada exitosamente';
                    break;
                default:
                    message = 'Contratación actualizada exitosamente';
            }
            
            Swal.fire('Éxito', message, 'success');
            handleCloseModal();
            fetchContrataciones();
            fetchStats();
        } catch (error) {
            console.error('Error al actualizar contratación:', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al actualizar la contratación', 'error');
        } finally {
            setSaving(false);
        }
    };

    // Agrupar contrataciones por estado
    const contratacionesPorEstado = contrataciones.reduce((acc, contratacion) => {
        const estado = contratacion.estado_solicitud;
        if (!acc[estado]) {
            acc[estado] = [];
        }
        acc[estado].push(contratacion);
        return acc;
    }, {});

    // Renderizar tarjeta de contratación
    const renderContratacionCard = (contratacion) => {
        const estado = contratacion.estado_solicitud;
        const config = estadosConfig[estado] || estadosConfig.solicitud_recibida;

        const isViewOnly = estado === 'terminada' || estado === 'eliminada' || estado === 'ofuscada';

        return (
            <div
                key={contratacion.id}
                className={`text-gray-900 border-2 rounded-lg p-4 transition-all hover:shadow-md cursor-pointer ${config.color}`}
                onClick={() => handleOpenModal(contratacion, isViewOnly ? 'view' : 'edit')}
            >
                <div className="text-gray-900 flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                        <span className="text-lg">{config.icon}</span>
                        <span className="font-bold text-sm text-gray-800">{contratacion.id_solicitud}</span>
                    </div>
                    <span className=" text-xs font-bold text-gray-800">
                        {new Date(contratacion.fecha_hora).toLocaleDateString()}
                    </span>
                </div>
                <div className="space-y-1">
                    <p className="font-bold text-gray-800">{contratacion.nombre_cliente}</p>
                    <p className="text-sm font-bold text-gray-800">{contratacion.rut_cliente}</p>
                    <p className="text-sm font-bold text-gray-800">{contratacion.plan_solicitado}</p>
                    {contratacion.executive_assigned && (
                        <p className="text-xs font-bold text-gray-800">Ejecutivo: {contratacion.executive_assigned}</p>
                    )}
                </div>
                <div className="mt-3 pt-2 border-t border-gray-200">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            handleShowHistorial(contratacion);
                        }}
                        className="w-full text-xs text-blue-600 hover:text-blue-800 flex items-center justify-center gap-1 font-bold py-1 hover:bg-blue-50 rounded"
                    >
                        📋 Ver Historial
                    </button>
                </div>
            </div>
        );
    };

    // Renderizar sección de estado
    const renderEstadoSection = (estado, titulo) => {
        const contratacionesEstado = contratacionesPorEstado[estado] || [];
        const config = estadosConfig[estado];
        
        if (contratacionesEstado.length === 0) return null;

        return (
            <div className="mb-8 text-gray-900">
                <div className="flex items-center gap-3 mb-4">
                    <span className="text-2xl">{config.icon}</span>
                    <h3 className="text-lg font-semibold text-gray-800">{titulo}</h3>
                    <span className="bg-gray-200 text-gray-900 px-2 py-1 rounded-full text-sm">
                        {contratacionesEstado.length}
                    </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {contratacionesEstado.map(renderContratacionCard)}
                </div>
            </div>
        );
    };

    return (
        <AuthGuard>
            <div className="min-h-screen bg-gray-50 p-6">
                {/* Header */}
                <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
                    <h1 className="text-3xl font-bold text-gray-800 mb-6">Trazabilidad de Contrataciones Móviles</h1>
                    
                    {/* Controles superiores */}
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-5 h-5 text-gray-900" />
                                    <input
                                        type="date"
                                        value={selectedDate}
                                        onChange={handleDateChange}
                                        className="text-gray-900 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                            </div>
                            
                            <button
                                onClick={handleNewSolicitud}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                            >
                                <Plus className="w-4 h-4" />
                                Nueva Solicitud
                            </button>
                        </div>
                    </div>
                </div>

                {/* Estadísticas */}
                <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
                    <h2 className="text-xl font-semibold text-gray-800 mb-4">Resumen de Contrataciones</h2>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                        {Object.entries(estadosConfig).map(([estado, config]) => (
                            <div key={estado} className={`p-4 rounded-lg border-2 ${config.color}`}>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="text-lg">{config.icon}</span>
                                    <span className="font-medium text-sm">{config.label}</span>
                                </div>
                                <p className="text-2xl font-bold">{stats[estado] || 0}</p>
                            </div>
                        ))}
                    </div>
                </div>
                        
                {/* Contrataciones por estado */}
                <div className="text-gray-900 bg-white rounded-lg shadow-sm p-6">
                    {/* Botones de filtro de estado */}
                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={() => setCurrentView('solicitud_recibida')}
                                className={`relative px-4 py-2 rounded-lg font-medium transition-colors ${
                                    currentView === 'solicitud_recibida'
                                        ? 'bg-blue-500 text-white'
                                        : 'bg-blue-100 text-gray-900 hover:bg-blue-200'
                                }`}
                            >
                                RECIBIDAS
                                {stats.solicitud_recibida > 0 && (
                                    <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center">
                                        {stats.solicitud_recibida}
                                    </span>
                                )}
                            </button>
                            
                            <button
                                onClick={() => setCurrentView('procesando')}
                                className={`relative px-4 py-2 rounded-lg font-medium transition-colors ${
                                    currentView === 'procesando'
                                        ? 'bg-yellow-500 text-white'
                                        : 'bg-yellow-100 text-gray-900 hover:bg-yellow-200'
                                }`}
                            >
                                PROCESANDO
                                {stats.procesando > 0 && (
                                    <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center">
                                        {stats.procesando}
                                    </span>
                                )}
                            </button>
                            
                            <button
                                onClick={() => setCurrentView('terminada')}
                                className={`relative px-4 py-2 rounded-lg font-medium transition-colors ${
                                    currentView === 'terminada'
                                        ? 'bg-green-500 text-white'
                                        : 'bg-green-100 text-gray-900 hover:bg-green-200'
                                }`}
                            >
                                TERMINADAS
                                {stats.terminada > 0 && (
                                    <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center">
                                        {stats.terminada}
                                    </span>
                                )}
                            </button>
                            
                            <button
                                onClick={() => setCurrentView('eliminada')}
                                className={`relative px-4 py-2 rounded-lg font-medium transition-colors ${
                                    currentView === 'eliminada'
                                        ? 'bg-red-500 text-white'
                                        : 'bg-red-100 text-gray-900 hover:bg-red-200'
                                }`}
                            >
                                ELIMINADAS
                                {stats.eliminada > 0 && (
                                    <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center">
                                        {stats.eliminada}
                                    </span>
                                )}
                            </button>
                            
                            <button
                                onClick={() => setCurrentView('ofuscada')}
                                className={`relative px-4 py-2 rounded-lg font-medium transition-colors ${
                                    currentView === 'ofuscada'
                                        ? 'bg-gray-500 text-white'
                                        : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                                }`}
                            >
                                OFUSCADAS
                                {stats.ofuscada > 0 && (
                                    <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center">
                                        {stats.ofuscada}
                                    </span>
                                )}
                            </button>
                        </div>
                    {loading ? (
                        <div className="text-center py-8">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                            <p className="mt-4 text-gray-900">Cargando contrataciones...</p>
                        </div>
                    ) : (
                        <div>
                            {currentView === 'eliminada' && renderEstadoSection('eliminada', 'ELIMINADAS')}
                            {currentView === 'solicitud_recibida' && renderEstadoSection('solicitud_recibida', 'Recibidas')}
                            {currentView === 'procesando' && renderEstadoSection('procesando', 'En Proceso')}
                            {currentView === 'terminada' && renderEstadoSection('terminada', 'Terminada')}
                            {currentView === 'ofuscada' && renderEstadoSection('ofuscada', 'Ofuscada')}
                            
                            {contrataciones.length === 0 && (
                                <div className="text-center py-8">
                                    <p className="text-gray-900">No hay contrataciones para la fecha seleccionada</p>
                                </div>
                            )}
                            
                            {contratacionesPorEstado[currentView]?.length === 0 && contrataciones.length > 0 && (
                                <div className="text-center py-8">
                                    <p className="text-gray-900">No hay contrataciones en esta categoría</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Modal */}
                {showModal && (
                    <div className="text-gray-900 fixed inset-0 bg-black bg-opacity-20 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-lg max-w-5xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
                            <div className="p-6">
                                {/* Header del modal */}
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-2xl font-bold text-gray-800">
                                        {modalType === 'create' ? 'Nueva Contratación Móvil' : 
                                         modalType === 'view' ? 'Ver Contratación' : 'Editar Contratación'}
                                    </h2>
                                    <button
                                        onClick={handleCloseModal}
                                        className="text-gray-900 hover:text-gray-900"
                                    >
                                        <X className="w-6 h-6" />
                                    </button>
                                </div>

                                {/* Información de estado y ejecutivo */}
                                {selectedContratacion && (
                                    <div className="bg-gray-50 p-4 rounded-lg mb-6">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                            <div>
                                                <span className="font-medium text-gray-900">ID Contratación:</span>
                                                <p className="text-gray-800">{selectedContratacion.id}</p>
                                            </div>
                                            <div>
                                                <span className="font-medium text-gray-900">Estado Actual:</span>
                                                <p className="text-gray-800 capitalize">{selectedContratacion.estado_solicitud?.replace('_', ' ')}</p>
                                            </div>
                                            <div>
                                                <span className="font-medium text-gray-900">Fecha Solicitud:</span>
                                                <p className="text-gray-800">{new Date(selectedContratacion.fecha_hora).toLocaleString()}</p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Tipo de Servicio - No modificable */}
                                <div className="mb-6">
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                        <label className="block text-sm font-medium text-blue-900 mb-1">
                                            Tipo de Servicio
                                        </label>
                                        <div className="text-lg font-semibold text-blue-800">
                                            📱 Móvil
                                        </div>
                                        <input type="hidden" name="tipo_servicio" value="movil" />
                                    </div>
                                </div>

                                {/* Sección Cliente */}
                                <div className="mb-8">
                                    <h3 className="text-xl font-bold text-gray-800 mb-4 border-b border-gray-200 pb-2">
                                        👤 Información del Cliente
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                RUT Cliente *
                                            </label>
                                            <input
                                                type="text"
                                                name="rut_cliente"
                                                value={formData.rut_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="12.345.678-9"
                                                className={`w-full border rounded-lg px-3 py-2 focus:ring-2 focus:border-transparent disabled:bg-gray-100 ${
                                                    formData.rut_cliente && modalType !== 'view'
                                                        ? validateRut(formData.rut_cliente)
                                                            ? 'border-green-500 focus:ring-green-500 bg-green-50'
                                                            : 'border-red-500 focus:ring-red-500 bg-red-50'
                                                        : 'border-gray-300 focus:ring-blue-500'
                                                }`}
                                                required
                                            />
                                            {formData.rut_cliente && modalType !== 'view' && (
                                                <p className={`text-xs mt-1 ${
                                                    validateRut(formData.rut_cliente)
                                                        ? 'text-green-600'
                                                        : 'text-red-600'
                                                }`}>
                                                    {validateRut(formData.rut_cliente)
                                                        ? '✓ RUT válido'
                                                        : '✗ RUT inválido'
                                                    }
                                                </p>
                                            )}
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Nombre Cliente *
                                            </label>
                                            <input
                                                type="text"
                                                name="nombre_cliente"
                                                value={formData.nombre_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                                required
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Fecha Nacimiento
                                            </label>
                                            <input
                                                type="date"
                                                name="fecha_nacimiento_cliente"
                                                value={formData.fecha_nacimiento_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                        

                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Número Contacto
                                            </label>
                                            <input
                                                type="text"
                                                name="numero_contacto_cliente"
                                                value={formData.numero_contacto_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="+56 9 1234 5678"
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                        

                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Dirección Cliente
                                            </label>
                                            <input
                                                type="text"
                                                name="direccion_cliente"
                                                value={formData.direccion_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="Calle 123, Depto 456"
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Email Cliente
                                            </label>
                                            <input
                                                type="email"
                                                name="email_contacto"
                                                value={formData.email_contacto}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="cliente@email.com"
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Región Cliente
                                            </label>
                                            <input
                                                type="text"
                                                name="region"
                                                value={formData.region}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="Región Metropolitana"
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Comuna Cliente
                                            </label>
                                            <input
                                                type="text"
                                                name="comuna"
                                                value={formData.comuna}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="Santiago"
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Sexo Cliente
                                            </label>
                                            <select
                                                name="sexo"
                                                value={formData.sexo}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            >
                                                <option value="">Seleccionar sexo</option>
                                                <option value="Masculino">Masculino</option>
                                                <option value="Femenino">Femenino</option>
                                                <option value="Otro">Otro</option>
                                            </select>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Empresa Cliente
                                            </label>
                                            <select
                                                name="empresa_cliente"
                                                value={formData.empresa_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            >
                                                <option value="">Seleccionar empresa</option>
                                                <option value="WOM">WOM</option>
                                                <option value="CLARO">CLARO</option>
                                                <option value="ENTEL">ENTEL</option>
                                                <option value="MOVISTAR">MOVISTAR</option>
                                                <option value="VTR">VTR</option>
                                                <option value="OTRO">OTRO</option>
                                            </select>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Monto que Paga
                                            </label>
                                            <input
                                                type="number"
                                                name="monto_pago_cliente"
                                                value={formData.monto_pago_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="25000"
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Sección Digisales */}
                                <div className="mb-6">
                                    <h3 className="text-xl font-bold text-gray-800 mb-4 border-b border-gray-200 pb-2">
                                        🏢 Información Digisales
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Ejecutivo Asignado
                                            </label>
                                            <input
                                                type="text"
                                                name="executive_assigned"
                                                value={formData.executive_assigned}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="Nombre del ejecutivo"
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Plan Solicitado
                                            </label>
                                            <select 
                                                name="plan_solicitado" 
                                                value={formData.plan_solicitado} 
                                                onChange={handleInputChange} 
                                                disabled={modalType === "view"} 
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            >
                                                <option value="">Seleccionar plan...</option>
                                                {planesList.map(plan => (
                                                    <option key={plan.id} value={plan.nombre_plan}>
                                                        {plan.nombre_plan} - ${plan.precio}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Fecha Solicitud
                                            </label>
                                            <input
                                                type="date"
                                                name="fecha_contratacion"
                                                value={formData.fecha_contratacion || new Date().toISOString().split('T')[0]}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Número Chip (Opcional)
                                            </label>
                                            <input
                                                type="text"
                                                name="numero_serie_chip"
                                                value={formData.numero_serie_chip}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="Número de serie del chip"
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                        
                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium text-gray-900 mb-1">
                                                Mensaje Original (Opcional)
                                            </label>
                                            <textarea
                                                name="mensaje_original"
                                                value={formData.mensaje_original}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                rows={3}
                                                placeholder="Mensaje original del cliente..."
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Botones de acción */}
                                <div className="flex justify-between items-center gap-3">
                                    {/* Botones izquierda */}
                                    <div className="flex gap-3">
                                        {modalType === 'edit' && selectedContratacion && (
                                            <>
                                                {selectedContratacion.estado_solicitud === 'solicitud_recibida' && (
                                                    <button
                                                        onClick={() => handleContratacionAction('eliminar')}
                                                        disabled={saving}
                                                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
                                                    >
                                                        {saving ? (
                                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                                        ) : (
                                                            <Trash2 className="w-4 h-4" />
                                                        )}
                                                        Eliminar
                                                    </button>
                                                )}
                                                
                                                {selectedContratacion.estado_solicitud === 'procesando' && (
                                                    <button
                                                        onClick={() => handleContratacionAction('ofuscar')}
                                                        disabled={saving}
                                                        className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 flex items-center gap-2"
                                                    >
                                                        {saving ? (
                                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                                        ) : (
                                                            <span className="w-4 h-4">🔒</span>
                                                        )}
                                                        Ofuscar
                                                    </button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                    
                                    {/* Botones derecha */}
                                    <div className="flex gap-3">
                                        <button
                                            onClick={handleCloseModal}
                                            className="px-4 py-2 text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50"
                                        >
                                            Cancelar
                                        </button>
                                        
                                        {modalType === 'create' && (
                                            <button
                                                onClick={handleCreateContratacion}
                                                disabled={saving}
                                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                                            >
                                                {saving ? (
                                                    <>
                                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                                        Guardando...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Save className="w-4 h-4" />
                                                        Crear Contratación
                                                    </>
                                                )}
                                            </button>
                                        )}
                                        
                                        {modalType === 'edit' && selectedContratacion && (
                                            <>
                                                {selectedContratacion.estado_solicitud === 'solicitud_recibida' && (
                                                    <button
                                                        onClick={() => handleContratacionAction('procesar')}
                                                        disabled={saving}
                                                        className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50 flex items-center gap-2"
                                                    >
                                                        {saving ? (
                                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                                        ) : (
                                                            <ArrowRight className="w-4 h-4" />
                                                        )}
                                                        Procesar
                                                    </button>
                                                )}
                                                
                                                {selectedContratacion.estado_solicitud === 'procesando' && (
                                                    <>
                                                        <button
                                                            onClick={() => handleContratacionAction('volver')}
                                                            disabled={saving}
                                                            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 flex items-center gap-2"
                                                        >
                                                            {saving ? (
                                                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                                            ) : (
                                                                <ArrowLeft className="w-4 h-4" />
                                                            )}
                                                            Volver
                                                        </button>
                                                        <button
                                                            onClick={() => handleContratacionAction('terminar')}
                                                            disabled={saving}
                                                            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
                                                        >
                                                            {saving ? (
                                                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                                            ) : (
                                                                <Save className="w-4 h-4" />
                                                            )}
                                                            Terminar
                                                        </button>
                                                    </>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Modal de Historial */}
                {showHistorial && (
                    <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4 text-gray-900">
                        <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
                            <div className="p-6">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-2xl font-bold text-gray-800">Historial de Control</h2>
                                    <button
                                        onClick={() => setShowHistorial(false)}
                                        className="text-gray-900 hover:text-gray-900"
                                    >
                                        <X className="w-6 h-6" />
                                    </button>
                                </div>
                                
                                {selectedContratacion && (
                                    <div className="bg-gray-50 p-4 rounded-lg mb-6">
                                        <h3 className="font-semibold text-gray-800 mb-2">
                                            Contratación: {selectedContratacion.id_solicitud}
                                        </h3>
                                        <p className="text-sm text-gray-900">
                                            Cliente: {selectedContratacion.nombre_cliente}
                                        </p>
                                    </div>
                                )}
                                
                                {loadingHistorial ? (
                                    <div className="text-center py-8">
                                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                                        <p className="mt-4 text-gray-900">Cargando historial...</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {historialData.length === 0 ? (
                                            <p className="text-center text-gray-900 py-8">
                                                No hay registros en el historial
                                            </p>
                                        ) : (
                                            historialData.map((registro, index) => (
                                                <div key={registro.id || index} className="border border-gray-200 rounded-lg p-4 bg-white">
                                                    <div className="flex justify-between items-start mb-3">
                                                        <div className="flex items-center gap-2">
                                                            <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-sm font-medium">
                                                                {registro.tipo_accion}
                                                            </span>
                                                            <span className="text-sm font-medium text-gray-800">
                                                                {registro.nombre_usuario_accion}
                                                            </span>
                                                        </div>
                                                        <span className="text-xs text-gray-500">
                                                            {new Date(registro.fecha_hora_accion).toLocaleString('es-CL', {
                                                                year: 'numeric',
                                                                month: '2-digit',
                                                                day: '2-digit',
                                                                hour: '2-digit',
                                                                minute: '2-digit'
                                                            })}
                                                        </span>
                                                    </div>
                                                    
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                                                        {registro.estado_anterior && (
                                                            <div>
                                                                <span className="font-medium text-gray-700">Estado Anterior:</span>
                                                                <p className="text-gray-600 capitalize">{registro.estado_anterior.replace('_', ' ')}</p>
                                                            </div>
                                                        )}
                                                        {registro.estado_nuevo && (
                                                            <div>
                                                                <span className="font-medium text-gray-700">Estado Nuevo:</span>
                                                                <p className="text-gray-600 capitalize">{registro.estado_nuevo.replace('_', ' ')}</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    {registro.observaciones && (
                                                        <div className="mt-3 pt-3 border-t border-gray-100">
                                                            <span className="font-medium text-gray-700">Observaciones:</span>
                                                            <p className="text-gray-600 text-sm mt-1">{registro.observaciones}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AuthGuard>
    );
}
















