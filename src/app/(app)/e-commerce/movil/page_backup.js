'use client';

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Calendar, Plus, Trash2, X, Save, RotateCcw, FileText, CheckCircle, EyeOff, Settings } from 'lucide-react';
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
        icon: FileText
    },
    procesando: {
        label: 'Procesando',
        color: 'bg-yellow-100 border-yellow-300 text-yellow-800',
        icon: Settings
    },
    terminada: {
        label: 'Terminada',
        color: 'bg-green-100 border-green-300 text-green-800',
        icon: CheckCircle
    },
    eliminada: {
        label: 'Eliminada',
        color: 'bg-red-100 border-red-300 text-red-800',
        icon: Trash2
    },
    ofuscada: {
        label: 'Ofuscada',
        color: 'bg-gray-100 border-gray-300 text-gray-800',
        icon: EyeOff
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
    const [regionesComunas, setRegionesComunas] = useState([]);
    const [regiones, setRegiones] = useState([]);
    const [comunasFiltradas, setComunasFiltradas] = useState([]);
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

    // Filtrar comunas por región
    const handleRegionChange = (region) => {
        const comunas = regionesComunas
            .filter(item => item.region === region)
            .map(item => item.comuna)
            .sort();
        setComunasFiltradas([...new Set(comunas)]);
        
        setFormData(prev => ({
            ...prev,
            region: region,
            comuna: '' // Reset comuna when region changes
        }));
    };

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
        setComunasFiltradas([]);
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
        
        // Cargar datos completos del cliente para todos los tipos de modal
        if (contratacion.rut_cliente) {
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
                    
                    // Filtrar comunas si hay región
                    if (cliente.region) {
                        const comunas = regionesComunas
                            .filter(item => item.region === cliente.region)
                            .map(item => item.comuna)
                            .sort();
                        setComunasFiltradas([...new Set(comunas)]);
                    }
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
        setComunasFiltradas([]);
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
                            
                            // Filtrar comunas si hay región
                            if (cliente.region) {
                                const comunas = regionesComunas
                                    .filter(item => item.region === cliente.region)
                                    .map(item => item.comuna)
                                    .sort();
                                setComunasFiltradas([...new Set(comunas)]);
                            }
                        }
                    } catch (error) {
                        console.error('Error al buscar cliente:', error);
                    }
                }
            }
        } else if (name === 'region') {
            handleRegionChange(value);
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

    // Actualizar contratación existente
    const handleUpdateContratacion = async () => {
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
            
            // Actualizar cliente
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
            
            // Actualizar contratación
            const dataToSend = {
                ...formData,
                genero_cliente: formData.sexo
            };
            
            await axios.put(`/api/e-commerce/movil/${selectedContratacion.id}`, {
                action: 'update',
                ...dataToSend
            });
            
            Swal.fire('Éxito', 'Contratación actualizada exitosamente', 'success');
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
                    // Cambiar vista a ofuscada automáticamente
                    setCurrentView('ofuscada');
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
        const IconComponent = config.icon;

        return (
            <div
                key={contratacion.id}
                className={`text-gray-900 border-2 rounded-lg p-4 transition-all hover:shadow-md cursor-pointer ${config.color}`}
                onClick={() => handleOpenModal(contratacion, isViewOnly ? 'view' : 'edit')}
            >
                <div className="text-gray-900 flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                        <IconComponent className="h-5 w-5" />
                        <span className="font-bold text-sm text-gray-800">{contratacion.id_solicitud}</span>
                    </div>
                    <span className="text-xs font-bold text-gray-800">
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
                        <FileText className="h-3 w-3" /> Ver Historial
                    </button>
                </div>
            </div>
        );
    };

    // Renderizar sección de estado
    const renderEstadoSection = (estado, titulo) => {
        const contratacionesEstado = contratacionesPorEstado[estado] || [];
        const config = estadosConfig[estado];
        const IconComponent = config.icon;
        
        if (contratacionesEstado.length === 0) return null;

        return (
            <div className="mb-8 text-gray-900">
                <div className="flex items-center gap-3 mb-4">
                    <IconComponent className="h-6 w-6" />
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
                                    <Calendar className="h-5 w-5 text-gray-600" />
                                    <input
                                        type="date"
                                        value={selectedDate}
                                        onChange={handleDateChange}
                                        className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                                <button
                                    onClick={handleNewSolicitud}
                                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                                >
                                    <Plus className="h-4 w-4" />
                                    Nueva Solicitud
                                </button>
                            </div>
                        </div>

                        {/* Estadísticas */}
                        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                            {Object.entries(estadosConfig).map(([key, config]) => {
                                const IconComponent = config.icon;
                                return (
                                    <div
                                        key={key}
                                        className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                                            currentView === key ? 'ring-2 ring-blue-500' : ''
                                        } ${config.color}`}
                                        onClick={() => setCurrentView(key)}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-2xl font-bold">{stats[key] || 0}</p>
                                                <p className="text-sm font-medium">{config.label}</p>
                                            </div>
                                            <IconComponent className="h-8 w-8" />
                                        </div>
                                    </div>
                                );
                            })}
                            <div className="p-4 rounded-lg border-2 bg-gray-100 border-gray-300">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-2xl font-bold text-gray-800">{stats.total || 0}</p>
                                        <p className="text-sm font-medium text-gray-800">Total</p>
                                    </div>
                                    <div className="h-8 w-8 bg-gray-400 rounded-full flex items-center justify-center">
                                        <span className="text-white font-bold">T</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Contenido principal */}
                <div className="bg-white rounded-lg shadow-sm p-6">
                    {loading ? (
                        <div className="flex justify-center items-center py-12">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                        </div>
                    ) : (
                        <div>
                            {currentView === 'all' ? (
                                <div>
                                    {renderEstadoSection('solicitud_recibida', 'Solicitudes Recibidas')}
                                    {renderEstadoSection('procesando', 'En Proceso')}
                                    {renderEstadoSection('terminada', 'Terminadas')}
                                    {renderEstadoSection('eliminada', 'Eliminadas')}
                                    {renderEstadoSection('ofuscada', 'Ofuscadas')}
                                </div>
                            ) : (
                                renderEstadoSection(currentView, estadosConfig[currentView]?.label || 'Estado')
                            )}
                            
                            {contrataciones.length === 0 && (
                                <div className="text-center py-12">
                                    <p className="text-gray-500 text-lg">No hay contrataciones para la fecha seleccionada</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Modal de formulario */}
                {showModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                            <div className="p-6">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-2xl font-bold text-gray-800">
                                        {modalType === 'create' ? 'Nueva Contratación Móvil' : 
                                         modalType === 'edit' ? 'Editar Contratación' : 'Ver Contratación'}
                                    </h2>
                                    <button
                                        onClick={handleCloseModal}
                                        className="text-gray-500 hover:text-gray-700"
                                    >
                                        <X className="h-6 w-6" />
                                    </button>
                                </div>

                                <form className="space-y-6">
                                    {/* Información de la solicitud */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                ID Chat
                                            </label>
                                            <input
                                                type="text"
                                                name="id_chat"
                                                value={formData.id_chat}
                                                onChange={handleInputChange}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                disabled={modalType === 'view'}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Plan Solicitado *
                                            </label>
                                            <select
                                                name="plan_solicitado"
                                                value={formData.plan_solicitado}
                                                onChange={handleInputChange}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                disabled={modalType === 'view'}
                                                required
                                            >
                                                <option value="">Seleccionar plan</option>
                                                {planesList.map((plan) => (
                                                    <option key={plan.id} value={plan.nombre_plan}>
                                                        {plan.nombre_plan} - ${plan.precio}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    {/* Información del cliente */}
                                    <div className="border-t pt-6">
                                        <h3 className="text-lg font-semibold text-gray-800 mb-4">Información del Cliente</h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    RUT Cliente *
                                                </label>
                                                <input
                                                    type="text"
                                                    name="rut_cliente"
                                                    value={formData.rut_cliente}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                    placeholder="12.345.678-9"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Nombre Cliente *
                                                </label>
                                                <input
                                                    type="text"
                                                    name="nombre_cliente"
                                                    value={formData.nombre_cliente}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Teléfono Contacto
                                                </label>
                                                <input
                                                    type="tel"
                                                    name="numero_contacto_cliente"
                                                    value={formData.numero_contacto_cliente}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Email Contacto
                                                </label>
                                                <input
                                                    type="email"
                                                    name="email_contacto"
                                                    value={formData.email_contacto}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Fecha Nacimiento
                                                </label>
                                                <input
                                                    type="date"
                                                    name="fecha_nacimiento_cliente"
                                                    value={formData.fecha_nacimiento_cliente}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Sexo
                                                </label>
                                                <select
                                                    name="sexo"
                                                    value={formData.sexo}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                >
                                                    <option value="">Seleccionar</option>
                                                    <option value="M">Masculino</option>
                                                    <option value="F">Femenino</option>
                                                    <option value="O">Otro</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Región
                                                </label>
                                                <select
                                                    name="region"
                                                    value={formData.region}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                >
                                                    <option value="">Seleccionar región</option>
                                                    {regiones.map((region) => (
                                                        <option key={region} value={region}>
                                                            {region}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Comuna
                                                </label>
                                                <select
                                                    name="comuna"
                                                    value={formData.comuna}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view' || !formData.region}
                                                >
                                                    <option value="">Seleccionar comuna</option>
                                                    {comunasFiltradas.map((comuna) => (
                                                        <option key={comuna} value={comuna}>
                                                            {comuna}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="md:col-span-2">
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Dirección
                                                </label>
                                                <input
                                                    type="text"
                                                    name="direccion_cliente"
                                                    value={formData.direccion_cliente}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Información adicional */}
                                    <div className="border-t pt-6">
                                        <h3 className="text-lg font-semibold text-gray-800 mb-4">Información Adicional</h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Empresa Cliente
                                                </label>
                                                <input
                                                    type="text"
                                                    name="empresa_cliente"
                                                    value={formData.empresa_cliente}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Monto Pago
                                                </label>
                                                <input
                                                    type="number"
                                                    name="monto_pago_cliente"
                                                    value={formData.monto_pago_cliente}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Ejecutivo Asignado
                                                </label>
                                                <input
                                                    type="text"
                                                    name="executive_assigned"
                                                    value={formData.executive_assigned}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Fecha Contratación
                                                </label>
                                                <input
                                                    type="date"
                                                    name="fecha_contratacion"
                                                    value={formData.fecha_contratacion}
                                                    onChange={handleInputChange}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                />
                                            </div>
                                            {modalType !== 'create' && (
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        Número Serie Chip
                                                    </label>
                                                    <input
                                                        type="text"
                                                        name="numero_serie_chip"
                                                        value={formData.numero_serie_chip}
                                                        onChange={handleInputChange}
                                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                        disabled={modalType === 'view'}
                                                    />
                                                </div>
                                            )}
                                            <div className="md:col-span-2">
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Mensaje Original
                                                </label>
                                                <textarea
                                                    name="mensaje_original"
                                                    value={formData.mensaje_original}
                                                    onChange={handleInputChange}
                                                    rows={3}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    disabled={modalType === 'view'}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Botones de acción */}
                                    <div className="border-t pt-6">
                                        <div className="flex flex-wrap gap-3 justify-end">
                                            <button
                                                type="button"
                                                onClick={handleCloseModal}
                                                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                                            >
                                                {modalType === 'view' ? 'Cerrar' : 'Cancelar'}
                                            </button>
                                            
                                            {modalType === 'create' && (
                                                <button
                                                    type="button"
                                                    onClick={handleCreateContratacion}
                                                    disabled={saving}
                                                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                                                >
                                                    {saving ? (
                                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                                    ) : (
                                                        <Save className="h-4 w-4" />
                                                    )}
                                                    {saving ? 'Guardando...' : 'Crear Contratación'}
                                                </button>
                                            )}
                                            
                                            {modalType === 'edit' && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={handleUpdateContratacion}
                                                        disabled={saving}
                                                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                                                    >
                                                        {saving ? (
                                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                                        ) : (
                                                            <Save className="h-4 w-4" />
                                                        )}
                                                        {saving ? 'Guardando...' : 'Actualizar'}
                                                    </button>
                                                    
                                                    {selectedContratacion?.estado_solicitud === 'solicitud_recibida' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleContratacionAction('procesar')}
                                                            disabled={saving}
                                                            className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                                                            title="Procesar"
                                                        >
                                                            <Settings className="h-4 w-4" />
                                                            Procesar
                                                        </button>
                                                    )}
                                                    
                                                    {selectedContratacion?.estado_solicitud === 'procesando' && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleContratacionAction('volver')}
                                                                disabled={saving}
                                                                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                                                                title="Volver a Recibida"
                                                            >
                                                                <RotateCcw className="h-4 w-4" />
                                                                Volver
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleContratacionAction('terminar')}
                                                                disabled={saving}
                                                                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                                                                title="Terminar"
                                                            >
                                                                <CheckCircle className="h-4 w-4" />
                                                                Terminar
                                                            </button>
                                                        </>
                                                    )}
                                                    
                                                    {(selectedContratacion?.estado_solicitud === 'solicitud_recibida' || 
                                                      selectedContratacion?.estado_solicitud === 'procesando') && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleContratacionAction('eliminar')}
                                                                disabled={saving}
                                                                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                                                                title="Eliminar"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                                Eliminar
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleContratacionAction('ofuscar')}
                                                                disabled={saving}
                                                                className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 disabled:opacity-50 transition-colors flex items-center gap-2"
                                                                title="Ofuscar"
                                                            >
                                                                <EyeOff className="h-4 w-4" />
                                                                Ofuscar
                                                            </button>
                                                        </>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                )}

                {/* Modal de historial */}
                {showHistorial && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                            <div className="p-6">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-2xl font-bold text-gray-800">
                                        Historial de Control - {selectedContratacion?.id_solicitud}
                                    </h2>
                                    <button
                                        onClick={() => setShowHistorial(false)}
                                        className="text-gray-500 hover:text-gray-700"
                                    >
                                        <X className="h-6 w-6" />
                                    </button>
                                </div>

                                {loadingHistorial ? (
                                    <div className="flex justify-center items-center py-12">
                                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {historialData.length === 0 ? (
                                            <p className="text-gray-500 text-center py-8">No hay historial disponible</p>
                                        ) : (
                                            historialData.map((item, index) => (
                                                <div key={index} className="border border-gray-200 rounded-lg p-4">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <span className="font-semibold text-gray-800">
                                                            {item.accion || 'Acción no especificada'}
                                                        </span>
                                                        <span className="text-sm text-gray-500">
                                                            {new Date(item.fecha_hora).toLocaleString()}
                                                        </span>
                                                    </div>
                                                    {item.observaciones && (
                                                        <p className="text-gray-600 text-sm">{item.observaciones}</p>
                                                    )}
                                                    {item.usuario && (
                                                        <p className="text-gray-500 text-xs mt-1">Por: {item.usuario}</p>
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
