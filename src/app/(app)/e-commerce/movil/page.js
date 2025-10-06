'use client';

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Calendar, Plus, Trash2, ArrowRight, ArrowLeft, X, Save } from 'lucide-react';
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
    sexo: '',
    numero_casa: '',
    depto_oficina_letra: ''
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
    const [, setRegionesComunas] = useState([]);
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
            comuna: '',
            numero_casa: '',
            depto_oficina_letra: ''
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
                        sexo: cliente.sexo || formDataToSet.sexo,
                        numero_casa: cliente.numero_casa || '',
                        depto_oficina_letra: cliente.depto_oficina_letra || ''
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
                                sexo: cliente.sexo || '',
                                numero_casa: cliente.numero_casa || '',
                                depto_oficina_letra: cliente.depto_oficina_letra || ''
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
                direccion: formData.direccion_cliente,
                numero_casa: formData.numero_casa,
                depto_oficina_letra: formData.depto_oficina_letra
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
                ...formData,
                genero_cliente: formData.sexo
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
                className={`text-gray-900 border-2 rounded-lg p-4 transition-all hover:shadow-lg hover:scale-[1.02] cursor-pointer ${config.color}`}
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
                <div className="mt-4 pt-3 border-t border-gray-200">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            handleShowHistorial(contratacion);
                        }}
                        className="w-full text-xs text-white flex items-center justify-center gap-1 font-bold py-1.5 rounded bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 shadow-sm hover:shadow transition-all duration-400 animate-shimmer"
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
            <div className="mb-12 text-gray-900">
                <div className="flex items-center gap-4 mb-8">
                    <div className={`p-3 rounded-xl bg-gradient-to-r ${config.gradient} shadow-lg`}>
                        <span className="text-2xl text-white drop-shadow-sm">{config.icon}</span>
                    </div>
                    <div className="flex-1">
                        <h3 className="text-2xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">{titulo}</h3>
                        <p className="text-sm text-gray-500 mt-1">Gestiona las contrataciones en este estado</p>
                    </div>
                    <div className={`px-4 py-2 rounded-xl bg-gradient-to-r ${config.gradient} text-gray-700 font-bold shadow-lg`}>
                        {contratacionesEstado.length} {contratacionesEstado.length === 1 ? 'contrato' : 'contratos'}
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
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
                    <div className="flex flex-col gap-6">
                        <div className="flex flex-col md:flex-row gap-6 items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="relative group">
                                    <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl blur opacity-25 group-hover:opacity-40 transition-opacity"></div>
                                    <div className="relative flex items-center gap-3 bg-white border-2 border-blue-200 rounded-xl px-4 py-3 shadow-lg">
                                        <Calendar className="w-5 h-5 text-blue-600" />
                                        <input
                                            type="date"
                                            value={selectedDate}
                                            onChange={handleDateChange}
                                            className="text-gray-900 bg-transparent border-none outline-none font-medium"
                                        />
                                    </div>
                                </div>
                            </div>
                            
                            <button
                                onClick={handleNewSolicitud}
                                className="group relative overflow-hidden bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-6 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"
                            >
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
                                <div className="relative flex items-center gap-2">
                                    <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" />
                                    Nueva Solicitud
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
               {/* Contrataciones por estado */}
<div className="text-gray-700 bg-white rounded-lg shadow-sm p-6">
    {/* Botones de filtro de estado */}
    <div className="flex flex-wrap gap-12 justify-center"> {/* Cambiado de gap-20 a gap-12 */}
        {/* Botón RECIBIDAS */}
        <div className="flex-shrink-0">
            <button
                onClick={() => setCurrentView('solicitud_recibida')}
                className={`relative px-12 py-8 rounded-xl font-semibold transition-colors duration-300 ${ // Botón más grande y solo transición de color
                    currentView === 'solicitud_recibida'
                        ? 'bg-blue-500 text-white shadow-lg'
                        : 'bg-blue-100 text-gray-900 hover:bg-blue-200'
                }`}
            >
                📩 RECIBIDAS
                {stats.solicitud_recibida > 0 && (
                    <span className="absolute bottom-2 left-2 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-xs rounded-full w-8 h-8 flex items-center justify-center font-bold shadow-md animate-pulse z-10">
                        {stats.solicitud_recibida}
                    </span>
                )}
            </button>
        </div>
        
        {/* Botón PROCESANDO */}
        <div className="flex-shrink-0">
            <button
                onClick={() => setCurrentView('procesando')}
                className={`group relative px-12 py-8 rounded-xl font-semibold transition-colors duration-300 ${
                    currentView === 'procesando'
                        ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-lg'
                        : 'bg-gradient-to-r from-amber-100 to-amber-200 text-amber-900 hover:from-amber-200 hover:to-amber-300'
                }`}
            >
                <span className="relative z-0 flex items-center gap-2">
                    ⚙️ PROCESANDO
                </span>
                {stats.procesando > 0 && (
                    <span className="absolute bottom-2 left-2 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-xs rounded-full w-8 h-8 flex items-center justify-center font-bold shadow-md animate-pulse z-10">
                        {stats.procesando}
                    </span>
                )}
            </button>
        </div>
        
        {/* Botón TERMINADAS */}
        <div className="flex-shrink-0">
            <button
                onClick={() => setCurrentView('terminada')}
                className={`group relative px-12 py-8 rounded-xl font-semibold transition-colors duration-300 ${
                    currentView === 'terminada'
                        ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg'
                        : 'bg-gradient-to-r from-emerald-100 to-emerald-200 text-emerald-900 hover:from-emerald-200 hover:to-emerald-300'
                }`}
            >
                <span className="relative z-0 flex items-center gap-2">
                    ✅ TERMINADAS
                </span>
                {stats.terminada > 0 && (
                    <span className="absolute bottom-2 left-2 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-xs rounded-full w-8 h-8 flex items-center justify-center font-bold shadow-md animate-pulse z-10">
                        {stats.terminada}
                    </span>
                )}
            </button>
        </div>
        
        {/* Botón ELIMINADAS */}
        <div className="flex-shrink-0">
            <button
                onClick={() => setCurrentView('eliminada')}
                className={`group relative px-12 py-8 rounded-xl font-semibold transition-colors duration-300 ${
                    currentView === 'eliminada'
                        ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg'
                        : 'bg-gradient-to-r from-red-100 to-red-200 text-red-900 hover:from-red-200 hover:to-red-300'
                }`}
            >
                <span className="relative z-0 flex items-center gap-2">
                    🗑️ ELIMINADAS
                </span>
                {stats.eliminada > 0 && (
                    <span className="absolute bottom-2 left-2 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-xs rounded-full w-8 h-8 flex items-center justify-center font-bold shadow-md animate-pulse z-10">
                        {stats.eliminada}
                    </span>
                )}
            </button>
        </div>
        
        {/* Botón OFUSCADAS */}
        <div className="flex-shrink-0">
            <button
                onClick={() => setCurrentView('ofuscada')}
                className={`group relative px-12 py-8 rounded-xl font-semibold transition-colors duration-300 ${
                    currentView === 'ofuscada'
                        ? 'bg-gradient-to-r from-slate-500 to-slate-600 text-white shadow-lg'
                        : 'bg-gradient-to-r from-slate-100 to-slate-200 text-slate-900 hover:from-slate-200 hover:to-slate-300'
                }`}
            >
                <span className="relative z-0 flex items-center gap-2">
                    🔒 OFUSCADAS
                </span>
                {stats.ofuscada > 0 && (
                    <span className="absolute bottom-2 left-2 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white text-xs rounded-full w-8 h-8 flex items-center justify-center font-bold shadow-md animate-pulse z-10">
                        {stats.ofuscada}
                    </span>
                )}
            </button>
        </div>
    </div>
</div>
                    {loading ? (
                        <div className="text-center py-12">
                            <div className="relative mx-auto w-16 h-16 mb-6">
                                <div className="absolute inset-0 rounded-full border-4 border-blue-200"></div>
                                <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-blue-600 animate-spin"></div>
                                <div className="absolute inset-2 rounded-full border-4 border-transparent border-t-blue-400 animate-spin" style={{animationDirection: 'reverse', animationDuration: '1.5s'}}></div>
                            </div>
                            <div className="space-y-2">
                                <p className="text-xl font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                                    Cargando contrataciones...
                                </p>
                                <p className="text-sm text-gray-500">Obteniendo la información más reciente</p>
                            </div>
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
                    <div className="text-gray-900 fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn pointer-events-auto">
                        <div className="fixed inset-0 pointer-events-auto" onClick={handleCloseModal}></div>
                        <div className="bg-white/95 backdrop-blur-sm rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-white/20 animate-slideUp pointer-events-auto relative z-10" onClick={(e) => e.stopPropagation()}>
                            <div className="p-8">
                                {/* Header del modal */}
                                <div className="flex justify-between items-center mb-8">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg animate-pulse-soft">
                                            <span className="text-2xl text-white">
                                                {modalType === 'create' ? '📱' : modalType === 'view' ? '👁️' : '✏️'}
                                            </span>
                                        </div>
                                        <div>
                                            <h2 className="text-3xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
                                                {modalType === 'create' ? 'Nueva Contratación Móvil' : 
                                                 modalType === 'view' ? 'Ver Contratación' : 'Editar Contratación'}
                                            </h2>
                                            <p className="text-sm text-gray-500 mt-1">
                                                {modalType === 'create' ? 'Crear una nueva solicitud de contratación' : 
                                                 modalType === 'view' ? 'Información detallada de la contratación' : 'Modificar datos de la contratación'}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleCloseModal}
                                        className="group p-2 hover:bg-red-50 rounded-xl transition-all duration-200 hover:scale-110"
                                    >
                                        <X className="w-6 h-6 text-gray-400 group-hover:text-red-500 transition-colors" />
                                    </button>
                                </div>

                                {/* Información de estado y ejecutivo */}
                                {selectedContratacion && (
                                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 p-6 rounded-2xl mb-8 shadow-sm">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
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
                                <div className="mb-8">
                                    <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 border border-blue-200 rounded-2xl p-6 shadow-sm">
                                        <label className="block text-sm font-medium text-blue-900 mb-2">
                                            Tipo de Servicio
                                        </label>
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-md">
                                                <span className="text-xl text-white">📱</span>
                                            </div>
                                            <span className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                                                Móvil
                                            </span>
                                        </div>
                                        <input type="hidden" name="tipo_servicio" value="movil" />
                                    </div>
                                </div>

                                {/* Sección Cliente */}
                                <div className="mb-8">
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-md">
                                            <span className="text-xl text-white">👤</span>
                                        </div>
                                        <h3 className="text-2xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
                                            Información del Cliente
                                        </h3>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                RUT Cliente *
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    name="rut_cliente"
                                                    value={formData.rut_cliente}
                                                    onChange={handleInputChange}
                                                    disabled={modalType === 'view'}
                                                    placeholder="12.345.678-9"
                                                    className={`w-full border-2 rounded-xl px-4 py-3 focus:ring-4 focus:border-transparent disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md ${
                                                        formData.rut_cliente && modalType !== 'view'
                                                            ? validateRut(formData.rut_cliente)
                                                                ? 'border-green-400 focus:ring-green-100 bg-green-50/50 focus:border-green-500'
                                                                : 'border-red-400 focus:ring-red-100 bg-red-50/50 focus:border-red-500'
                                                            : 'border-gray-200 focus:ring-blue-100 focus:border-blue-500 hover:border-gray-300'
                                                    }`}
                                                    required
                                                />
                                            </div>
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
                                        
                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                Nombre Cliente *
                                            </label>
                                            <input
                                                type="text"
                                                name="nombre_cliente"
                                                value={formData.nombre_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md hover:border-gray-300"
                                                required
                                            />
                                        </div>
                                        
                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                Fecha Nacimiento
                                            </label>
                                            <input
                                                type="date"
                                                name="fecha_nacimiento_cliente"
                                                value={formData.fecha_nacimiento_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md hover:border-gray-300"
                                            />
                                        </div>
                                        

                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                Número Contacto
                                            </label>
                                            <input
                                                type="text"
                                                name="numero_contacto_cliente"
                                                value={formData.numero_contacto_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="+56 9 1234 5678"
                                                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md hover:border-gray-300"
                                            />
                                        </div>
                                        

                                        
                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                Dirección Cliente
                                            </label>
                                            <input
                                                type="text"
                                                name="direccion_cliente"
                                                value={formData.direccion_cliente}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="Calle 123, Depto 456"
                                                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md hover:border-gray-300"
                                            />
                                        </div>
                                        
                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                Número de Casa/Edificio
                                            </label>
                                            <input
                                                type="text"
                                                name="numero_casa"
                                                value={formData.numero_casa}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="123"
                                                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md hover:border-gray-300"
                                            />
                                        </div>
                                        
                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                DEPTO/OFICINA/LETRA O CASA INTERNA
                                            </label>
                                            <input
                                                type="text"
                                                name="depto_oficina_letra"
                                                value={formData.depto_oficina_letra}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="Depto 456, Oficina A, Casa B"
                                                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md hover:border-gray-300"
                                            />
                                        </div>
                                        
                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                Email Cliente
                                            </label>
                                            <input
                                                type="email"
                                                name="email_contacto"
                                                value={formData.email_contacto}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="cliente@email.com"
                                                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md hover:border-gray-300"
                                            />
                                        </div>
                                        
                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                Región Cliente
                                            </label>
                                            <input
                                                type="text"
                                                name="region"
                                                value={formData.region}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="Región Metropolitana"
                                                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md hover:border-gray-300"
                                            />
                                        </div>
                                        
                                        <div className="group">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2 group-focus-within:text-blue-600 transition-colors">
                                                Comuna Cliente
                                            </label>
                                            <input
                                                type="text"
                                                name="comuna"
                                                value={formData.comuna}
                                                onChange={handleInputChange}
                                                disabled={modalType === 'view'}
                                                placeholder="Santiago"
                                                className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:ring-4 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md hover:border-gray-300"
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
                                <div className="flex justify-between items-center gap-4 pt-6 border-t border-gray-100">
                                    {modalType === 'create' && (
                                        <>
                                            {/* Espacio vacío para centrar el botón cancelar */}
                                            <div></div>
                                            
                                            {/* Botones centrales y derecha para crear */}
                                            <div className="flex gap-4">
                                                <button
                                                    onClick={handleCloseModal}
                                                    className="group px-6 py-3 text-gray-700 border-2 border-gray-200 rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all duration-200 font-medium shadow-sm hover:shadow-md hover:scale-[1.02]"
                                                >
                                                    <span className="flex items-center gap-2">
                                                        <X className="w-4 h-4 group-hover:rotate-90 transition-transform duration-200" />
                                                        Cancelar
                                                    </span>
                                                </button>
                                                
                                                <button
                                                    onClick={handleCreateContratacion}
                                                    disabled={saving}
                                                    className="group px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-lg hover:shadow-xl hover:scale-105 flex items-center gap-3 animate-shimmer"
                                                >
                                                    {saving ? (
                                                        <>
                                                            <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                                                            <span>Guardando...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Save className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" />
                                                            <span>Crear Contratación</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        </>
                                    )}
                                    
                                    {modalType === 'view' && (
                                        <>
                                            {/* Espacio vacío para centrar el botón cancelar */}
                                            <div></div>
                                            
                                            {/* Solo botón cancelar para vista */}
                                            <button
                                                onClick={handleCloseModal}
                                                className="group px-8 py-3 bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-xl hover:from-gray-700 hover:to-gray-800 transition-all duration-200 font-medium shadow-lg hover:shadow-xl hover:scale-105 flex items-center gap-3"
                                            >
                                                <X className="w-5 h-5 group-hover:rotate-90 transition-transform duration-200" />
                                                <span>Cerrar</span>
                                            </button>
                                            
                                            {/* Espacio vacío para centrar */}
                                            <div></div>
                                        </>
                                    )}
                                    
                                    {modalType === 'edit' && selectedContratacion && (
                                        <>
                                            {/* ESTADO: SOLICITUD RECIBIDA */}
                                            {selectedContratacion.estado_solicitud === 'solicitud_recibida' && (
                                                <>
                                                    {/* Botón izquierda: Eliminar */}
                                                    <button
                                                        onClick={() => handleContratacionAction('eliminar')}
                                                        disabled={saving}
                                                        className="group px-6 py-3 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl hover:from-red-700 hover:to-red-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-lg hover:shadow-xl hover:scale-105 flex items-center gap-3"
                                                    >
                                                        {saving ? (
                                                            <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                                                        ) : (
                                                            <Trash2 className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" />
                                                        )}
                                                        <span>Eliminar</span>
                                                    </button>
                                                    
                                                    {/* Botón centro: Cancelar */}
                                                    <button
                                                        onClick={handleCloseModal}
                                                        className="group px-6 py-3 text-gray-700 border-2 border-gray-200 rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all duration-200 font-medium shadow-sm hover:shadow-md flex items-center gap-2"
                                                    >
                                                        <X className="w-4 h-4 group-hover:rotate-90 transition-transform duration-200" />
                                                        <span>Cancelar</span>
                                                    </button>
                                                    
                                                    {/* Botón derecha: Procesar */}
                                                    <button
                                                        onClick={() => handleContratacionAction('procesar')}
                                                        disabled={saving}
                                                        className="group px-6 py-3 bg-gradient-to-r from-yellow-600 to-orange-600 text-white rounded-xl hover:from-yellow-700 hover:to-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-lg hover:shadow-xl hover:scale-105 flex items-center gap-3"
                                                    >
                                                        {saving ? (
                                                            <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                                                        ) : (
                                                            <ArrowRight className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" />
                                                        )}
                                                        <span>Procesar</span>
                                                    </button>
                                                </>
                                            )}
                                            
                                            {/* ESTADO: PROCESANDO */}
                                            {selectedContratacion.estado_solicitud === 'procesando' && (
                                                <>
                                                    {/* Botón izquierda: Volver */}
                                                    <button
                                                        onClick={() => handleContratacionAction('volver')}
                                                        disabled={saving}
                                                        className="group px-6 py-3 bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-xl hover:from-gray-700 hover:to-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-lg hover:shadow-xl hover:scale-105 flex items-center gap-3"
                                                    >
                                                        {saving ? (
                                                            <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                                                        ) : (
                                                            <ArrowLeft className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" />
                                                        )}
                                                        <span>Volver</span>
                                                    </button>
                                                    
                                                    {/* Botón centro: Cancelar */}
                                                    <button
                                                        onClick={handleCloseModal}
                                                        className="group px-6 py-3 text-gray-700 border-2 border-gray-200 rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all duration-200 font-medium shadow-sm hover:shadow-md flex items-center gap-2"
                                                    >
                                                        <X className="w-4 h-4 group-hover:rotate-90 transition-transform duration-200" />
                                                        <span>Cancelar</span>
                                                    </button>
                                                    
                                                    {/* Botones derecha: Terminar y Ofuscar */}
                                                    <div className="flex gap-3">
                                                        <button
                                                            onClick={() => handleContratacionAction('terminar')}
                                                            disabled={saving}
                                                            className="group px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-lg hover:shadow-xl hover:scale-105 flex items-center gap-3"
                                                        >
                                                            {saving ? (
                                                                <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                                                            ) : (
                                                                <Save className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" />
                                                            )}
                                                            <span>Terminar</span>
                                                        </button>
                                                        
                                                        <button
                                                            onClick={() => handleContratacionAction('ofuscar')}
                                                            disabled={saving}
                                                            className="group px-6 py-3 bg-gradient-to-r from-gray-600 to-slate-600 text-white rounded-xl hover:from-gray-700 hover:to-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-lg hover:shadow-xl hover:scale-105 flex items-center gap-3"
                                                        >
                                                            {saving ? (
                                                                <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                                                            ) : (
                                                                <span className="text-lg group-hover:scale-110 transition-transform duration-200">🔒</span>
                                                            )}
                                                            <span>Ofuscar</span>
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                            
                                            {/* Para otros estados (terminada, eliminada, ofuscada) - solo mostrar botón cerrar */}
                                            {!['solicitud_recibida', 'procesando'].includes(selectedContratacion.estado_solicitud) && (
                                                <>
                                                    <div></div>
                                                    <button
                                                        onClick={handleCloseModal}
                                                        className="group px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 font-medium shadow-lg hover:shadow-xl hover:scale-105 flex items-center gap-3 justify-center"
                                                    >
                                                        <X className="w-5 h-5 group-hover:rotate-90 transition-transform duration-200" />
                                                        <span>Cerrar</span>
                                                    </button>
                                                    <div></div>
                                                </>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                            <div className="mt-8 flex justify-center">
                                <button
                                    onClick={() => setShowHistorial(false)}
                                    className="group px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 font-medium shadow-lg hover:shadow-xl hover:scale-105 flex items-center gap-3 justify-center"
                                >
                                    <X className="w-5 h-5 group-hover:rotate-90 transition-transform duration-200" />
                                    <span>Cerrar Historial</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Modal de Historial */}
                {showHistorial && (
                    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4 text-gray-900 animate-fadeIn pointer-events-auto">
                        <div className="fixed inset-0 pointer-events-auto" onClick={() => setShowHistorial(false)}></div>
                        <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto shadow-2xl border border-gray-100 animate-slideUp pointer-events-auto relative z-10" onClick={(e) => e.stopPropagation()}>
                            <div className="p-8">
                                <div className="flex justify-between items-center mb-8">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center animate-pulse-soft">
                                            <span className="text-white text-lg">📊</span>
                                        </div>
                                        <h2 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">Historial de Control</h2>
                                    </div>
                                    <button
                                        onClick={() => setShowHistorial(false)}
                                        className="group p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-all duration-200"
                                    >
                                        <X className="w-6 h-6 group-hover:rotate-90 transition-transform duration-200" />
                                    </button>
                                </div>
                                
                                {selectedContratacion && (
                                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-2xl mb-8 border border-blue-100 shadow-sm">
                                        <h3 className="font-bold text-gray-800 mb-3 text-lg flex items-center gap-2">
                                            <span className="text-blue-600">📋</span>
                                            Contratación: {selectedContratacion.id_solicitud}
                                        </h3>
                                        <p className="text-gray-700 flex items-center gap-2">
                                            <span className="text-indigo-600">👤</span>
                                            Cliente: <span className="font-medium">{selectedContratacion.nombre_cliente}</span>
                                        </p>
                                    </div>
                                )}
                                
                                {loadingHistorial ? (
                                    <div className="text-center py-12">
                                        <div className="relative mx-auto w-16 h-16 mb-6">
                                            <div className="absolute inset-0 rounded-full border-4 border-blue-200"></div>
                                            <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
                                        </div>
                                        <p className="text-gray-600 font-medium">Cargando historial...</p>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        {historialData.length === 0 ? (
                                            <div className="text-center py-12 bg-gray-50 rounded-2xl border border-gray-100 shadow-sm">
                                                <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                                                    <span className="text-2xl">📭</span>
                                                </div>
                                                <p className="text-gray-600 font-medium text-lg">
                                                    No hay registros en el historial
                                                </p>
                                                <p className="text-gray-500 text-sm mt-2">
                                                    Los cambios de estado se registrarán aquí
                                                </p>
                                            </div>
                                        ) : (
                                            historialData.map((registro, index) => (
                                                <div key={registro.id || index} className="border border-gray-200 rounded-xl p-6 bg-white shadow-sm hover:shadow-md transition-all duration-200 hover:border-blue-200">
                                                    <div className="flex justify-between items-start mb-4">
                                                        <div className="flex items-center gap-3">
                                                            <span className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium shadow-sm">
                                                                {registro.tipo_accion}
                                                            </span>
                                                            <span className="text-sm font-semibold text-gray-800 flex items-center gap-1">
                                                                <span className="text-indigo-500">👤</span>
                                                                {registro.nombre_usuario_accion}
                                                            </span>
                                                        </div>
                                                        <span className="text-sm text-gray-500 bg-gray-50 px-3 py-1 rounded-full font-medium">
                                                            {new Date(registro.fecha_hora_accion).toLocaleString('es-CL', {
                                                                year: 'numeric',
                                                                month: '2-digit',
                                                                day: '2-digit',
                                                                hour: '2-digit',
                                                                minute: '2-digit'
                                                            })}
                                                        </span>
                                                    </div>
                                                    
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 bg-gray-50 p-4 rounded-xl">
                                                        {registro.estado_anterior && (
                                                            <div className="bg-white p-3 rounded-lg shadow-sm border border-gray-100">
                                                                <span className="font-semibold text-gray-700 flex items-center gap-2 mb-2">
                                                                    <span className="text-red-500">⬅️</span>
                                                                    Estado Anterior:
                                                                </span>
                                                                <p className="text-gray-600 capitalize font-medium">{registro.estado_anterior.replace('_', ' ')}</p>
                                                            </div>
                                                        )}
                                                        {registro.estado_nuevo && (
                                                            <div className="bg-white p-3 rounded-lg shadow-sm border border-gray-100">
                                                                <span className="font-semibold text-gray-700 flex items-center gap-2 mb-2">
                                                                    <span className="text-green-500">➡️</span>
                                                                    Estado Nuevo:
                                                                </span>
                                                                <p className="text-gray-600 capitalize font-medium">{registro.estado_nuevo.replace('_', ' ')}</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    {registro.observaciones && (
                                                        <div className="mt-5 pt-4 border-t border-gray-200">
                                                            <span className="font-semibold text-gray-700 flex items-center gap-2 mb-2">
                                                                <span className="text-blue-500">💬</span>
                                                                Observaciones:
                                                            </span>
                                                            <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 text-gray-700 mt-2 italic">
                                                                {registro.observaciones}
                                                            </div>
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
            
        </AuthGuard>
    );
}



