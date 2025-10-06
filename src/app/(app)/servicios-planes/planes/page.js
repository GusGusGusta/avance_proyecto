// src/app/(app)/servicios-planes/planes/page.js

'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Plus, Edit, Settings, CircleSlash2, CheckCircle2, Trash2 } from 'lucide-react';
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { useAuth } from '../../../context/AuthContext';
import CanalesPremiumModal from './CanalesPremiumModal';

// TanStack Table imports
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    flexRender,
} from '@tanstack/react-table';

// Custom Hook para Debounce
function useDebounce(value, delay) {
    const [debouncedValue, setDebouncedValue] = useState(value);
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);
        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);
    return debouncedValue;
}

// Helper component for column filters
const Filter = React.memo(function Filter({ column }) {
    const columnFilterValue = column.getFilterValue();
    const [inputValue, setInputValue] = useState(columnFilterValue ?? '');
    const debouncedInputValue = useDebounce(inputValue, 500);
    const inputRef = useRef(null);
    const isInputFocusedRef = useRef(false);

    useEffect(() => {
        const currentColumnFilterValue = column.getFilterValue();
        if (!isInputFocusedRef.current && (currentColumnFilterValue ?? '') !== inputValue) {
            setInputValue(currentColumnFilterValue ?? '');
        }
    }, [columnFilterValue, inputValue, column]);

    useEffect(() => {
        if ((column.getFilterValue() ?? '') !== debouncedInputValue) {
            column.setFilterValue(debouncedInputValue);
            if (isInputFocusedRef.current && inputRef.current) {
                requestAnimationFrame(() => {
                    if (inputRef.current) {
                        inputRef.current.focus();
                        const val = inputRef.current.value;
                        inputRef.current.setSelectionRange(val.length, val.length);
                    }
                });
            }
        }
    }, [debouncedInputValue, column]);

    const columnHeader = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

    return (
        <div className="relative w-full">
            <input
                ref={inputRef}
                type="text"
                name="filter"
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onFocus={() => { isInputFocusedRef.current = true; }}
                onBlur={() => { isInputFocusedRef.current = false; }}
                placeholder={`Buscar ${columnHeader}...`}
                className="w-full pr-7 px-2 py-1 text-sm border border-gray-300 rounded-md shadow-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                onClick={e => e.stopPropagation()}
            />
            {inputValue && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setInputValue('');
                        column.setFilterValue(undefined);
                        if (inputRef.current) {
                            inputRef.current.focus();
                        }
                    }}
                    className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-500 hover:text-gray-700"
                    title="Limpiar filtro"
                >
                    <X size={14} />
                </button>
            )}
        </div>
    );
});

export default function PlanesPage() {
    const { hasPermission } = useAuth();
    const [planes, setPlanes] = useState([]);
    const [canalesStreaming, setCanalesStreaming] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [showStreamingModal, setShowStreamingModal] = useState(false);
    const [showClaroPlansModal, setShowClaroPlansModal] = useState(false);
    const [claroPlansData, setClaroPlansData] = useState([]);
    const [loadingClaroPlans, setLoadingClaroPlans] = useState(false);
    const [filteredClaroPlans, setFilteredClaroPlans] = useState([]);
    const [claroFilters, setClaroFilters] = useState({
        nombre: '',
        tipo: '',
        precio: ''
    });
    const [claroSortConfig, setClaroSortConfig] = useState({ key: null, direction: 'asc' });

    const [editingPlan, setEditingPlan] = useState(null);
    const [editingStreamingChannel, setEditingStreamingChannel] = useState(null);
    const [selectedStreamingChannels, setSelectedStreamingChannels] = useState([]);

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [globalFilter, setGlobalFilter] = useState('');
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });
    
    // Estado para visibilidad de columnas
    const [columnVisibility, setColumnVisibility] = useState({
        plan_contratar: false, // Ocultar Plan a Contratar
        ed: false, // Ocultar ED
        fecha_creacion: false, // Ocultar Fecha Creación
        costo_normal: false, // Ocultar Costo Normal
    });

    const [formData, setFormData] = useState({
        tipo_plan: '',
        proveedor: 'claro',
        cantidad_productos: '1',
        plan_contratar: '1 Play',
        nombre_plan: '',
        // Campos de precio
        precio_normal: '', // precio normal
        ed: '', // hcf / ftth
        precio_nacional: '', // precio nacional
        precio_promo: '', // precio promo
        cuota: '', // porcentaje
        promo_activo: false, // checkbox para activar precio promo
        estado: 'activo',
        tiene_vencimiento: false,
        fecha_limite: '', // Nueva fecha límite para expiración del plan
        // Selección de servicios para planes hogar
        servicios_incluidos: {
            internet: true,  // Internet siempre incluido por defecto
            telefono: false,
            tv: false
        },
        // Campos hogar
        velocidad_subida: '',
        velocidad_bajada: '',
        streaming: '',
        canales_tv: '',
        decodificador: false,
        plan_tv: '',
        plan_telefonico: 'telefono',
        // Campos móvil
        internet: '',
        minutos: '',
        mensajes: '',
        larga_distancia: false,
        roaming: false,
        redes_sociales: ''
    });

    const [streamingChannelForm, setStreamingChannelForm] = useState({
        nombre_canal: '',
        estado: 'activo'
    });

    // Efecto para bloquear scroll cuando se abren modales
    useEffect(() => {
        if (showModal || showStreamingModal) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        
        // Cleanup al desmontar el componente
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [showModal, showStreamingModal]);

    const fetchPlanes = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/servicios/planes');
            setPlanes(response.data);
            // Verificar fechas límite y actualizar planes expirados
            await checkExpiredPlans(response.data);
        } catch (error) {
            console.error('Error al cargar planes:', error);
            Swal.fire('Error', 'No se pudieron cargar los planes.', 'error');
        } finally {
            setLoading(false);
        }
    }, []);

    // Función para verificar y actualizar planes expirados
    const checkExpiredPlans = async (planesData) => {
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Establecer a medianoche para comparación exacta
        
        const expiredPlans = planesData.filter(plan => {
            if (!plan.fecha_limite) return false;
            const fechaLimite = new Date(plan.fecha_limite);
            fechaLimite.setHours(0, 0, 0, 0);
            return fechaLimite <= today && plan.estado === 'activo';
        });

        // Actualizar planes expirados a inactivo
        for (const plan of expiredPlans) {
            try {
                await axios.put(`/api/servicios/planes?id=${plan.id}`, {
                    ...plan,
                    estado: 'inactivo'
                });
                console.log(`Plan ${plan.nombre_plan} (ID: ${plan.id}) marcado como inactivo por fecha límite`);
            } catch (error) {
                console.error(`Error al actualizar plan expirado ${plan.id}:`, error);
            }
        }

        // Si hay planes expirados, recargar la lista
        if (expiredPlans.length > 0) {
            const updatedResponse = await axios.get('/api/servicios/planes');
            setPlanes(updatedResponse.data);
        }
    };

    const fetchCanalesStreaming = useCallback(async () => {
        try {
            const response = await axios.get('/api/servicios/planes/canales');
            setCanalesStreaming(response.data);
        } catch (error) {
            console.error('Error al cargar canales de streaming:', error);
        }
    }, []);

    const fetchClaroPlansData = useCallback(async () => {
        setLoadingClaroPlans(true);
        try {
            const response = await fetch('/claro_json.json');
            if (!response.ok) {
                throw new Error('Error al cargar el archivo JSON');
            }
            const data = await response.json();
            
            // Procesar y filtrar los datos relevantes
            const processedData = data.map(plan => {
                // Extraer velocidades de las características
                const velocidadBajada = plan.caracteristicas?.find(c => 
                    c.fc_TITULO?.toLowerCase().includes('bajada')
                )?.fc_VALOR || '';
                
                const velocidadSubida = plan.caracteristicas?.find(c => 
                    c.fc_TITULO?.toLowerCase().includes('subida')
                )?.fc_VALOR || '';
                
                // Extraer canales de TV si existen
                const canalesTV = plan.caracteristicas?.find(c => 
                    c.fc_TITULO?.toLowerCase().includes('canales')
                )?.fc_VALOR || '';
                
                // Extraer streaming/plataformas
                const streaming = plan.caracteristicasPromocion?.map(p => p.fc_ALT_IMG).join(', ') || '';
                
                return {
                    id: plan.fi_PLAN,
                    nombre: plan.fc_NOMBRE,
                    descripcion: plan.fc_DESCRIPCION,
                    precio: plan.fi_PRECIO_PLAN,
                    precioTachado: plan.fc_PRECIO_TACHADO,
                    familia: plan.fc_FAMILIA,
                    tipoDisponibilidad: plan.fc_TIPO_DISPONIBILIDAD,
                    textosCaja: plan.fc_TEXTO_CAJA,
                    velocidadBajada,
                    velocidadSubida,
                    canalesTV,
                    streaming,
                    categoria: plan.fi_CATEGORIA,
                    servicio: plan.fi_SERVICIO,
                    activo: plan.fi_ACTIVO === 1
                };
            }).filter(plan => plan.activo); // Solo mostrar planes activos
            
            setClaroPlansData(processedData);
            setFilteredClaroPlans(processedData);
        } catch (error) {
            console.error('Error al cargar datos de planes Claro:', error);
            Swal.fire('Error', 'No se pudieron cargar los planes de Claro', 'error');
        } finally {
            setLoadingClaroPlans(false);
        }
    }, []);

    // Función para filtrar planes de Claro
    const filterClaroPlans = useCallback(() => {
        let filtered = [...claroPlansData];
        
        // Aplicar filtros
        if (claroFilters.nombre) {
            filtered = filtered.filter(plan => 
                plan.nombre.toLowerCase().includes(claroFilters.nombre.toLowerCase())
            );
        }
        
        if (claroFilters.tipo) {
            filtered = filtered.filter(plan => 
                plan.tipoDisponibilidad.toLowerCase().includes(claroFilters.tipo.toLowerCase())
            );
        }
        
        if (claroFilters.precio) {
            const maxPrice = parseInt(claroFilters.precio);
            filtered = filtered.filter(plan => plan.precio <= maxPrice);
        }
        
        // Aplicar ordenamiento
        if (claroSortConfig.key) {
            filtered.sort((a, b) => {
                let aValue = a[claroSortConfig.key];
                let bValue = b[claroSortConfig.key];
                
                if (claroSortConfig.key === 'precio') {
                    aValue = parseInt(aValue) || 0;
                    bValue = parseInt(bValue) || 0;
                } else {
                    aValue = aValue?.toString().toLowerCase() || '';
                    bValue = bValue?.toString().toLowerCase() || '';
                }
                
                if (aValue < bValue) {
                    return claroSortConfig.direction === 'asc' ? -1 : 1;
                }
                if (aValue > bValue) {
                    return claroSortConfig.direction === 'asc' ? 1 : -1;
                }
                return 0;
            });
        }
        
        setFilteredClaroPlans(filtered);
    }, [claroPlansData, claroFilters, claroSortConfig]);

    // Efecto para aplicar filtros cuando cambien
    useEffect(() => {
        filterClaroPlans();
    }, [filterClaroPlans]);

    // Función para manejar ordenamiento
    const handleClaroSort = (key) => {
        let direction = 'asc';
        if (claroSortConfig.key === key && claroSortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setClaroSortConfig({ key, direction });
    };

    // Función para determinar cantidad de productos
    const getCantidadProductos = (textosCaja) => {
        if (!textosCaja) return '1';
        const texto = textosCaja.toLowerCase();
        if (texto.includes('doble pack')) return '2';
        if (texto.includes('triple pack')) return '3';
        return '1';
    };

    // Función para copiar datos del plan
    const copyPlanData = (plan) => {
        const cantidadProductos = getCantidadProductos(plan.textosCaja);
        const precioNormal = plan.precioTachado && plan.precioTachado !== '' ? 
            parseInt(plan.precioTachado) : plan.precio;
        
        // Concatenar nombre y descripción para el nombre del plan
        const nombreCompleto = plan.descripcion ? 
            `${plan.nombre} - ${plan.descripcion}` : 
            plan.nombre;
        
        // Establecer plan_contratar según cantidad de productos
        let planContratar = '';
        if (cantidadProductos === '1') {
            planContratar = '1 PLAY';
        } else if (cantidadProductos === '2') {
            planContratar = '2 PLAY';
        } else if (cantidadProductos === '3') {
            planContratar = '3 PLAY';
        }
        
        setFormData({
            ...formData,
            nombre_plan: nombreCompleto,
            cantidad_productos: cantidadProductos,
            plan_contratar: planContratar,
            precio_nacional: plan.precio.toString(),
            precio_normal: precioNormal.toString(),
            descripcion: plan.descripcion || '',
            proveedor: 'claro',
            tipo_plan: 'hogar', // Por defecto siempre será 'hogar'
            velocidad_bajada: plan.velocidadBajada || '',
            velocidad_subida: plan.velocidadSubida || ''
        });
        
        // Cerrar modal
        setShowClaroPlansModal(false);
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('es-CL', {
            style: 'currency',
            currency: 'CLP',
            minimumFractionDigits: 0
        }).format(amount);
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('es-CL', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getTipoPlanColor = (tipo) => {
        switch (tipo) {
            case 'hogar':
                return 'bg-blue-100 text-blue-800';
            case 'movil':
                return 'bg-green-100 text-green-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    const getEstadoColor = (estado) => {
        switch (estado) {
            case 'activo':
                return 'bg-green-100 text-green-800';
            case 'inactivo':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validaciones de campos obligatorios
        if (!formData.nombre_plan.trim()) {
            Swal.fire('Error de Validación', 'El nombre del plan es obligatorio.', 'warning');
            return;
        }
        
        if (!formData.ed) {
            Swal.fire('Error de Validación', 'El campo ED (HCF/FTTH) es obligatorio.', 'warning');
            return;
        }
        
        if (!formData.precio_normal || parseFloat(formData.precio_normal) <= 0) {
            Swal.fire('Error de Validación', 'El precio normal es requerido y debe ser mayor a 0.', 'warning');
            return;
        }
        
        // Validar precio promo si está activado
        if (formData.promo_activo) {
            if (!formData.precio_promo || parseFloat(formData.precio_promo) <= 0) {
                Swal.fire('Error de Validación', 'El precio promo debe ser mayor a 0 cuando está activado.', 'warning');
                return;
            }
            
            if (parseFloat(formData.precio_promo) >= parseFloat(formData.precio_normal)) {
                Swal.fire('Error de Validación', 'El precio promo debe ser menor al precio normal.', 'warning');
                return;
            }
            
            if (!formData.cuota || parseFloat(formData.cuota) <= 0 || parseFloat(formData.cuota) > 100) {
                Swal.fire('Error de Validación', 'La cuota debe estar entre 1% y 100%.', 'warning');
                return;
            }
        }
        
        // Validar selección de servicios
        const serviciosSeleccionados = Object.values(formData.servicios_incluidos).filter(Boolean).length;
        const cantidadProductos = parseInt(formData.cantidad_productos);
        
        if (serviciosSeleccionados !== cantidadProductos) {
            Swal.fire({
                title: 'Error de Validación',
                text: `Debes seleccionar exactamente ${cantidadProductos} servicio${cantidadProductos > 1 ? 's' : ''} para un plan de ${cantidadProductos} producto${cantidadProductos > 1 ? 's' : ''}. Actualmente tienes ${serviciosSeleccionados} seleccionado${serviciosSeleccionados > 1 ? 's' : ''}.`,
                icon: 'warning',
                confirmButtonText: 'Entendido'
            });
            return;
        }

        // Validar duplicados en el frontend
        const planDuplicado = planes.find(plan => 
            plan.tipo_plan === formData.tipo_plan &&
            plan.proveedor === formData.proveedor &&
            plan.nombre_plan === formData.nombre_plan &&
            plan.precio_normal === parseInt(formData.precio_normal) &&
            (!editingPlan || plan.id !== editingPlan.id) // Excluir el plan actual si estamos editando
        );

        if (planDuplicado) {
            Swal.fire({
                title: 'Plan Duplicado',
                text: 'Ya existe un plan con la misma combinación de tipo, proveedor, nombre y precio normal.',
                icon: 'warning',
                confirmButtonText: 'Entendido'
            });
            return;
        }
        
        try {
            const submitData = { ...formData };
            
            // Limpiar campos según el tipo de plan
            if (submitData.tipo_plan === 'hogar') {
                // Limpiar campos móvil
                submitData.minutos = null;
                submitData.mensajes = null;
                submitData.larga_distancia = null;
                submitData.roaming = null;
                submitData.redes_sociales = null;
                
                // Establecer campos según servicios seleccionados
                submitData.internet = submitData.servicios_incluidos.internet ? 'internet' : null;
                submitData.plan_telefonico = submitData.servicios_incluidos.telefono ? (submitData.plan_telefonico || 'telefono') : null;
                submitData.plan_tv = submitData.servicios_incluidos.tv ? (submitData.plan_tv || 'tv') : null;
                
                // Convertir streaming array a string
                submitData.streaming = selectedStreamingChannels.join(', ');
            } else if (submitData.tipo_plan === 'movil') {
                // Limpiar campos hogar
                submitData.velocidad_subida = null;
                submitData.velocidad_bajada = null;
                submitData.streaming = null;
                submitData.canales_tv = null;
                submitData.decodificador = null;
                submitData.plan_tv = null;
                submitData.plan_telefonico = null;
                
                // Para móvil, el campo internet se maneja diferente
                submitData.internet = submitData.internet || null;
            }

            if (editingPlan) {
                await axios.put(`/api/servicios/planes?id=${editingPlan.id}`, submitData);
                Swal.fire('Éxito', 'Plan actualizado correctamente', 'success');
            } else {
                await axios.post('/api/servicios/planes', submitData);
                Swal.fire('Éxito', 'Plan creado correctamente', 'success');
            }
            
            setShowModal(false);
            resetForm();
            fetchPlanes();
        } catch (error) {
            console.error('Error al guardar plan:', error);
            Swal.fire('Error', error.response?.data?.error || 'Error al guardar el plan', 'error');
        }
    };

    const handleEdit = (plan) => {
        setEditingPlan(plan);
        const cantidad = plan.cantidad_productos || '1';
        const planContratar = cantidad === '1' ? '1 Play' : cantidad === '2' ? '2 Play' : '3 Play';
        
        // Formatear fecha para input type="date" (YYYY-MM-DD)
        let fechaFormateada = '';
        if (plan.fecha_limite) {
            const fecha = new Date(plan.fecha_limite);
            fechaFormateada = fecha.toISOString().split('T')[0];
        }
        
        // Determinar servicios incluidos basado en los campos de la base de datos
        const serviciosIncluidos = {
            internet: !!(plan.incluye_internet === 1 || plan.incluye_internet === true),
            telefono: !!(plan.incluye_telefonia === 1 || plan.incluye_telefonia === true),
            tv: !!(plan.incluye_tv === 1 || plan.incluye_tv === true)
        };
        
        setFormData({
            tipo_plan: plan.tipo_plan,
            proveedor: plan.proveedor || 'claro',
            cantidad_productos: cantidad,
            plan_contratar: plan.plan_contratar || planContratar,
            nombre_plan: plan.nombre_plan,
            // Nuevos campos de precio
            ed: plan.ed || '',
            precio_normal: plan.precio_normal || '',
            precio_nacional: plan.precio_nacional || '',
            precio_promo: plan.precio_promo || '',
            cuota: plan.cuota || '',
            promo_activo: !!(plan.precio_promo && plan.precio_promo !== ''),
            estado: plan.estado,
            tiene_vencimiento: !!plan.fecha_limite,
            fecha_limite: fechaFormateada,
            servicios_incluidos: serviciosIncluidos,
            velocidad_subida: plan.velocidad_subida || '',
            velocidad_bajada: plan.velocidad_bajada || '',
            streaming: plan.streaming || '',
            canales_tv: plan.canales_tv || '',
            decodificador: plan.decodificador === 1,
            plan_tv: plan.plan_tv || '',
            plan_telefonico: plan.plan_telefonico || '',
            internet: plan.internet || '',
            minutos: plan.minutos || '',
            mensajes: plan.mensajes || '',
            larga_distancia: plan.larga_distancia === 1,
            roaming: plan.roaming === 1,
            redes_sociales: plan.redes_sociales || ''
        });
        
        // Cargar canales de streaming seleccionados
        if (plan.streaming) {
            setSelectedStreamingChannels(plan.streaming.split(', ').map(s => s.trim()));
        } else {
            setSelectedStreamingChannels([]);
        }
        
        setShowModal(true);
    };

    const handleDisable = async (plan) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: `¿Deseas desactivar el plan "${plan.nombre_plan}"?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, desactivar',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                await axios.put(`/api/servicios/planes?id=${plan.id}`, { ...plan, estado: 'inactivo' });
                Swal.fire('¡Desactivado!', 'El plan ha sido desactivado.', 'success');
                fetchPlanes();
            } catch (error) {
                console.error('Error al desactivar plan:', error);
                Swal.fire('Error', 'No se pudo desactivar el plan', 'error');
            }
        }
    };

    const handleEnable = async (plan) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: `¿Deseas activar el plan "${plan.nombre_plan}"?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#10b981',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, activar',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                await axios.put(`/api/servicios/planes?id=${plan.id}`, { ...plan, estado: 'activo' });
                Swal.fire('¡Activado!', 'El plan ha sido activado.', 'success');
                fetchPlanes();
            } catch (error) {
                console.error('Error al activar plan:', error);
                Swal.fire('Error', 'No se pudo activar el plan', 'error');
            }
        }
    };

    const resetForm = () => {
        setFormData({
            tipo_plan: '',
            proveedor: 'claro',
            cantidad_productos: '1',
            plan_contratar: '1 Play',
            nombre_plan: '',
            // Nuevos campos de precio
            ed: '',
            precio_normal: '',
            precio_nacional: '',
            precio_promo: '',
            cuota: '',
            promo_activo: false,
            estado: 'activo',
            tiene_vencimiento: false,
            fecha_limite: '',
            servicios_incluidos: {
                internet: false,
                telefono: false,
                tv: false
            },
            velocidad_subida: '',
            velocidad_bajada: '',
            streaming: '',
            canales_tv: '',
            decodificador: false,
            plan_tv: '',
            plan_telefonico: 'telefono',
            internet: '',
            minutos: '',
            mensajes: '',
            larga_distancia: false,
            roaming: false,
            redes_sociales: ''
        });
        setSelectedStreamingChannels([]);
        setEditingPlan(null);
    };

    const columns = useMemo(() => [
        {
            accessorKey: 'tipo_plan',
            header: 'Tipo',
            cell: info => (
                <div className="flex justify-center">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getTipoPlanColor(info.getValue())}`}>
                        {info.getValue() === 'hogar' ? 'Hogar' : 'Móvil'}
                    </span>
                </div>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: (row, columnId, filterValue) => {
                if (filterValue === 'Todos') return true;
                return row.original.tipo_plan === filterValue;
            },
        },
        {
            accessorKey: 'proveedor',
            header: 'Proveedor',
            cell: info => (
                <div className="flex justify-center">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        info.getValue() === 'claro' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                        {info.getValue()?.toUpperCase()}
                    </span>
                </div>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'plan_contratar',
            header: 'Plan a Contratar',
            cell: info => (
                <p className="text-xs text-gray-900">{info.getValue()}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'nombre_plan',
            header: 'Nombre del Plan',
            cell: info => (
                <p className="text-xs text-gray-900">{info.getValue()}</p>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'precio_normal',
            header: 'Precio Normal',
            cell: info => (
                <p className="text-xs text-gray-700">{info.getValue() ? formatCurrency(info.getValue()) : 'N/A'}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'ed',
            header: 'ED',
            cell: info => (
                <p className="text-xs text-gray-700">{info.getValue() || 'N/A'}</p>
            ),
            size: 80,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'precio_nacional',
            header: 'Precio Nacional',
            cell: info => (
                <p className="text-xs text-gray-700">{info.getValue() ? formatCurrency(info.getValue()) : 'N/A'}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'precio_promo',
            header: 'Precio Promo',
            cell: info => (
                <p className="text-xs text-gray-700">{info.getValue() ? formatCurrency(info.getValue()) : 'N/A'}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'cuota',
            header: 'Cuota (%)',
            cell: info => (
                <p className="text-xs text-gray-700">{info.getValue() ? `${info.getValue()}%` : 'N/A'}</p>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'fecha_creacion',
            header: 'Fecha Creación',
            cell: info => (
                <p className="text-xs text-gray-700">{formatDate(info.getValue())}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: false,
        },
        {
            accessorKey: 'fecha_limite',
            header: 'Término',
            cell: info => (
                <p className="text-xs text-gray-700">{info.getValue() ? formatDate(info.getValue()) : 'Sin límite'}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: false,
        },
        {
            accessorKey: 'estado',
            header: 'Estado',
            cell: info => (
                <div className="flex justify-center">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getEstadoColor(info.getValue())}`}>
                        {info.getValue().charAt(0).toUpperCase() + info.getValue().slice(1)}
                    </span>
                </div>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: (row, columnId, filterValue) => {
                if (filterValue === 'Todos') return true;
                return row.original.estado === filterValue;
            },
        },
        {
            id: 'acciones',
            header: 'Acciones',
            cell: ({ row }) => (
                <div className="flex justify-center space-x-2">
                    {/* Botón Editar con validación de permiso */}
                    {hasPermission('SERVICIOS_PLANES_EDIT') && (
                        <button onClick={() => handleEdit(row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Plan">
                            <Edit size={16} />
                        </button>
                    )}
                    {/* Botón Desactivar (solo si está activo) */}
                    {row.original.estado === 'activo' && hasPermission('SERVICIOS_PLANES_EDIT') && (
                        <button onClick={() => handleDisable(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Desactivar Plan">
                            <CircleSlash2 size={16} />
                        </button>
                    )}
                    {/* Botón Activar (solo si está inactivo) */}
                    {row.original.estado === 'inactivo' && hasPermission('SERVICIOS_PLANES_EDIT') && (
                        <button onClick={() => handleEnable(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Activar Plan">
                            <CheckCircle2 size={16} />
                        </button>
                    )}
                </div>
            ),
            size: 100,
            enableSorting: false,
            enableColumnFilter: false,
        },
    ], [handleEdit, handleDisable, handleEnable, hasPermission]);

    const table = useReactTable({
        data: planes,
        columns: columns,
        state: {
            columnFilters,
            sorting,
            globalFilter,
            pagination,
            columnVisibility,
        },
        onColumnFiltersChange: setColumnFilters,
        onSortingChange: setSorting,
        onGlobalFilterChange: setGlobalFilter,
        onPaginationChange: setPagination,
        onColumnVisibilityChange: setColumnVisibility,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        manualPagination: false,
        manualFiltering: false,
        manualSorting: false,
    });

    useEffect(() => {
        fetchPlanes();
        fetchCanalesStreaming();
    }, [fetchPlanes, fetchCanalesStreaming]);

    // Funciones auxiliares para manejo de streaming
    const handleStreamingChannelSubmit = async (e) => {
        e.preventDefault();
        
        try {
            if (editingStreamingChannel) {
                await axios.put(`/api/servicios/planes/canales?id=${editingStreamingChannel.id}`, streamingChannelForm);
                Swal.fire('Éxito', 'Canal actualizado correctamente', 'success');
            } else {
                await axios.post('/api/servicios/planes/canales', streamingChannelForm);
                Swal.fire('Éxito', 'Canal creado correctamente', 'success');
            }
            
            setStreamingChannelForm({ nombre_canal: '', estado: 'activo' });
            setEditingStreamingChannel(null);
            fetchCanalesStreaming();
        } catch (error) {
            console.error('Error al guardar canal:', error);
            Swal.fire('Error', error.response?.data?.error || 'Error al guardar el canal', 'error');
        }
    };

    const handleEditStreamingChannel = (channel) => {
        setEditingStreamingChannel(channel);
        setStreamingChannelForm({
            nombre_canal: channel.nombre_canal,
            estado: channel.estado
        });
    };

    const handleDeleteStreamingChannel = async (id) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: 'Esta acción no se puede deshacer',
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
                Swal.fire('Eliminado', 'Canal eliminado correctamente', 'success');
                fetchCanalesStreaming();
            } catch (error) {
                console.error('Error al eliminar canal:', error);
                Swal.fire('Error', 'No se pudo eliminar el canal', 'error');
            }
        }
    };



    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
                <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Gestión de Planes</h1>
                <div className="flex space-x-3 self-end md:self-center">
                    <input
                        type="text"
                        placeholder="Buscar en todos los campos..."
                        value={globalFilter ?? ''}
                        onChange={(e) => setGlobalFilter(e.target.value)}
                        className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                    />
                    <button 
                        onClick={() => setShowModal(true)}
                        className="bg-green-700 hover:bg-green-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300 flex items-center gap-2"
                    >
                        <Plus size={16} />
                        Nuevo Plan
                    </button>
                    <button 
                        onClick={() => setShowStreamingModal(true)}
                        className="bg-purple-700 hover:bg-purple-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300 flex items-center gap-2"
                    >
                        <Settings size={16} />
                        Canales Premium
                    </button>
                    <button 
                        onClick={fetchPlanes}
                        className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300"
                    >
                        Actualizar
                    </button>
                </div>
            </div>

            <div className="flex-grow overflow-x-auto bg-white rounded-xl shadow-md mt-2" style={{ height: 'calc(90vh - 10rem)' }}>
                <table className="min-w-full divide-y divide-gray-200 table-fixed" style={{ width: table.getTotalSize() }}>
                    <thead className="bg-gray-100">
                        {table.getHeaderGroups().map(headerGroup => (
                            <tr key={headerGroup.id}>
                                {headerGroup.headers.map(header => (
                                    <th key={header.id} colSpan={header.colSpan} className="px-5 text-center text-xs font-bold text-gray-900 uppercase" style={{ width: header.getSize() }}>
                                        {header.isPlaceholder ? null : (
                                            <div className="flex items-center gap-1 cursor-pointer select-none" onClick={header.column.getToggleSortingHandler()}>
                                                {flexRender(header.column.columnDef.header, header.getContext())}
                                                {{ asc: '🔼', desc: '🔽' }[header.column.getIsSorted() ?? null]}
                                            </div>
                                        )}
                                    </th>
                                ))}
                            </tr>
                        ))}
                        {table.getHeaderGroups().map(headerGroup => (
                            <tr key={`${headerGroup.id}-filters`}>
                                {headerGroup.headers.map(header => (
                                    <th key={`${header.id}-filter`} colSpan={header.colSpan} className="py-2 px-4 text-left text-xs font-semibold text-gray-600 uppercase" style={{ width: header.getSize() }}>
                                        {header.column.getCanFilter() && (
                                            header.column.id === 'tipo_plan' ? (
                                <select
                                    onChange={(e) => header.column.setFilterValue(e.target.value || undefined)}
                                    value={(header.column.getFilterValue() ?? 'Todos')}
                                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                                    onClick={e => e.stopPropagation()}
                                >
                                    <option value="Todos">Todos</option>
                                    <option value="hogar">Hogar</option>
                                    <option value="movil">Móvil</option>
                                </select>
                            ) : header.column.id === 'estado' ? (
                                <select
                                    onChange={(e) => header.column.setFilterValue(e.target.value || undefined)}
                                    value={(header.column.getFilterValue() ?? 'Todos')}
                                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                                    onClick={e => e.stopPropagation()}
                                >
                                    <option value="Todos">Todos</option>
                                    <option value="activo">Activo</option>
                                    <option value="inactivo">Inactivo</option>
                                </select>
                            ) : (
                                <Filter column={header.column} />
                            )
                                        )}
                                    </th>
                                ))}
                            </tr>
                        ))}
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {table.getRowModel().rows.map(row => (
                            <tr key={row.id} className="hover:bg-gray-50">
                                {row.getVisibleCells().map(cell => (
                                    <td key={cell.id} className="py-2 px-4 text-xs text-gray-900 font-medium truncate" style={{ width: cell.column.getSize() }}>
                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                    </td>
                                ))}
                            </tr>
                        ))}
                        {table.getRowModel().rows.length === 0 && (
                            <tr>
                                <td colSpan={table.getAllColumns().length} className="text-center py-4 text-gray-500">
                                    No se encontraron planes.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center mt-4 p-3 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
                <div className="flex items-center gap-2 mb-2 sm:mb-0">
                    <span className="text-sm text-gray-700">Registros por página:</span>
                    <select
                        value={table.getState().pagination.pageSize}
                        onChange={e => { table.setPageSize(Number(e.target.value)); }}
                        className="px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                    >
                        {[10, 15, 20, 25, 50].map(pageSize => (
                            <option key={pageSize} value={pageSize}>{pageSize}</option>
                        ))}
                    </select>
                </div>
                <span className="text-sm text-gray-700 mb-2 sm:mb-0">
                    Mostrando {table.getRowModel().rows.length > 0 ? table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1 : 0} a {Math.min((table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize, table.getFilteredRowModel().rows.length)} de {table.getFilteredRowModel().rows.length} registros
                </span>
                <div className="flex space-x-2">
                    <button onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Primera Página">
                        <ChevronsLeft size={16} />
                    </button>
                    <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Página Anterior">
                        <ChevronLeft size={16} />
                    </button>
                    <span className="px-3 py-1 text-sm text-gray-700 self-center">
                        Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount() > 0 ? table.getPageCount() : 1}
                    </span>
                    <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Siguiente Página">
                        <ChevronRight size={16} />
                    </button>
                    <button onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Última Página">
                        <ChevronsRight size={16} />
                    </button>
                </div>
            </div>

            {/* Modal para crear/editar plan */}
            {showModal && (
                <div className="select-none fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4" onClick={(e) => {
                    if (e.target === e.currentTarget) {
                        // setShowModal(false);
                        //resetForm();
                    }
                }}>
                    <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto relative">
                        {/* Botón de cierre (cruz) */}
                        <button
                            onClick={() => {
                                setShowModal(false);
                                resetForm();
                            }}
                            className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 transition-colors"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                        <h2 className="text-xl font-bold mb-4 text-black">
                            {editingPlan ? 'Editar Plan' : 'Crear Nuevo Plan'}
                        </h2>
                        <form onSubmit={handleSubmit}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-black mb-1">
                                        Tipo de Plan *
                                    </label>
                                    <select
                                        value={formData.tipo_plan}
                                        onChange={(e) => setFormData({...formData, tipo_plan: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                        required
                                    >
                                        <option value="">Seleccionar tipo</option>
                                        <option value="hogar">Hogar</option>
                                        <option value="movil">Móvil</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-black mb-1">
                                        Nombre del Plan *
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.nombre_plan}
                                        onChange={(e) => setFormData({...formData, nombre_plan: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-black mb-1">
                                        ED (HFC / FTTH / HCF-FTTH) *
                                    </label>
                                    <select
                                        value={formData.ed}
                                        onChange={(e) => setFormData({...formData, ed: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                        required
                                    >
                                        <option value="">Seleccionar ED</option>
                                        <option value="HFC">HFC</option>
                                        <option value="FTTH">FTTH</option>
                                        <option value="HCF-FTTH">HCF-FTTH</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-black mb-1">
                                        Precio Normal *
                                    </label>
                                    <input
                                        type="number"
                                        step="1"
                                        min="0"
                                        value={formData.precio_normal}
                                        onChange={(e) => {
                                            // Remover decimales del valor
                                            const valor = Math.floor(parseFloat(e.target.value) || 0);
                                            setFormData({...formData, precio_normal: valor.toString()});
                                        }}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                        required
                                        placeholder="Ingrese el precio normal sin decimales"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-black mb-1">
                                        Precio Nacional *
                                    </label>
                                    <div className="flex gap-2">
                                        <input
                                            type="number"
                                            step="1"
                                            min="0"
                                            value={formData.precio_nacional}
                                            onChange={(e) => {
                                                // Remover decimales del valor
                                                const valor = Math.floor(parseFloat(e.target.value) || 0);
                                                setFormData({...formData, precio_nacional: valor.toString()});
                                            }}
                                            className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                            required
                                            placeholder="Ingrese el precio nacional sin decimales"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowClaroPlansModal(true);
                                                fetchClaroPlansData();
                                            }}
                                            className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-md transition-colors duration-200 whitespace-nowrap"
                                            title="Ver planes Claro disponibles"
                                        >
                                            Planes Claro
                                        </button>
                                    </div>
                                </div>
                                
                                {/* Checkbox para activar costo promo */}
                                <div className="md:col-span-2">
                                    <div className="flex items-center space-x-3">
                                        <input
                                            type="checkbox"
                                            id="promo_activo"
                                            checked={formData.promo_activo}
                                            onChange={(e) => setFormData({...formData, promo_activo: e.target.checked})}
                                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                        />
                                        <label htmlFor="promo_activo" className="text-sm font-bold text-black">
                                            Activar Precio Promocional
                                        </label>
                                    </div>
                                </div>
                                
                                {/* Campos de precio promo y cuota - solo si está activado */}
                                {formData.promo_activo && (
                                    <div className="md:col-span-2 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-bold text-black mb-1">
                                                    Precio Promo *
                                                </label>
                                                <input
                                                    type="number"
                                                    step="1"
                                                    min="0"
                                                    value={formData.precio_promo}
                                                    onChange={(e) => {
                                                        // Remover decimales del valor
                                                        const valor = Math.floor(parseFloat(e.target.value) || 0);
                                                        setFormData({...formData, precio_promo: valor.toString()});
                                                    }}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                    required
                                                    placeholder="Ingrese el precio promocional"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-bold text-black mb-1">
                                                    Cuota (%) *
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    min="0"
                                                    max="100"
                                                    value={formData.cuota}
                                                    onChange={(e) => setFormData({...formData, cuota: e.target.value})}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                    required
                                                    placeholder="Ingrese el porcentaje de cuota"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                                <div>
                                    <label className="block text-sm font-bold text-black mb-1">
                                        Estado
                                    </label>
                                    <select
                                        value={formData.estado}
                                        onChange={(e) => setFormData({...formData, estado: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                    >
                                        <option value="activo">Activo</option>
                                        <option value="inactivo">Inactivo</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-black mb-1">
                                        Proveedor *
                                    </label>
                                    <select
                                        value={formData.proveedor}
                                        onChange={(e) => setFormData({...formData, proveedor: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                        required
                                    >
                                        <option value="claro">CLARO</option>
                                        <option value="vtr">VTR</option>
                                    </select>
                                </div>

                                {/* Campos específicos para planes hogar */}
                                {formData.tipo_plan === 'hogar' && (
                                    <>
                                        <div>
                                            <label className="block text-sm font-bold text-black mb-1">
                                                Cantidad de Productos *
                                            </label>
                                            <select
                                                value={formData.cantidad_productos}
                                                onChange={(e) => {
                                                    const cantidad = e.target.value;
                                                    const planContratar = cantidad === '1' ? '1 Play' : cantidad === '2' ? '2 Play' : '3 Play';
                                                    
                                                    // Solo resetear servicios si NO estamos editando un plan existente
                                                    let nuevosServicios = formData.servicios_incluidos;
                                                    if (!editingPlan) {
                                                        nuevosServicios = {
                                                            internet: false,
                                                            telefono: false,
                                                            tv: false
                                                        };
                                                    }
                                                    
                                                    // Limpiar campos según la cantidad de productos
                                                    let updatedFormData = {
                                                        ...formData, 
                                                        cantidad_productos: cantidad, 
                                                        plan_contratar: planContratar,
                                                        servicios_incluidos: nuevosServicios
                                                    };
                                                    
                                                    // Solo limpiar campos específicos si NO estamos editando
                                                    if (!editingPlan) {
                                                        updatedFormData.plan_telefonico = 'telefono';
                                                        updatedFormData.plan_tv = '';
                                                        updatedFormData.canales_tv = '';
                                                        updatedFormData.decodificador = false;
                                                        setSelectedStreamingChannels([]);
                                                    }
                                                    
                                                    setFormData(updatedFormData);
                                                }}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                required
                                            >
                                                <option value="1">1 Producto</option>
                                                <option value="2">2 Productos</option>
                                                <option value="3">3 Productos</option>
                                            </select>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Plan a Contratar *
                                            </label>
                                            <input
                                                type="text"
                                                value={formData.plan_contratar}
                                                readOnly
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-800"
                                             />
                                         </div>
                                        
                                        {/* Selección de Servicios */}
                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-bold text-black mb-3">
                                                Servicios a Incluir *
                                            </label>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                {/* Internet */}
                                                <div className={`flex items-center p-3 border-2 rounded-lg cursor-pointer transition-all ${
                                                    formData.servicios_incluidos.internet 
                                                        ? 'border-green-500 bg-green-50' 
                                                        : 'border-gray-300 bg-gray-50 hover:border-gray-400'
                                                }`}
                                                onClick={() => {
                                                    const serviciosSeleccionados = Object.values(formData.servicios_incluidos).filter(Boolean).length;
                                                    const maxServicios = parseInt(formData.cantidad_productos);
                                                    
                                                    // Si está seleccionado, permitir deseleccionar
                                                    if (formData.servicios_incluidos.internet) {
                                                        setFormData({
                                                            ...formData,
                                                            servicios_incluidos: {
                                                                ...formData.servicios_incluidos,
                                                                internet: false
                                                            }
                                                        });
                                                    }
                                                    // Si no está seleccionado, verificar límite
                                                    else if (serviciosSeleccionados < maxServicios) {
                                                        setFormData({
                                                            ...formData,
                                                            servicios_incluidos: {
                                                                ...formData.servicios_incluidos,
                                                                internet: true
                                                            }
                                                        });
                                                    }
                                                }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.servicios_incluidos.internet}
                                                        onChange={() => {}} // Manejado por el onClick del div
                                                        className="mr-3 h-4 w-4 text-blue-600"
                                                    />
                                                    <div>
                                                        <span className={`text-sm font-semibold ${
                                                            formData.servicios_incluidos.internet ? 'text-green-800' : 'text-gray-600'
                                                        }`}>📡 Internet</span>
                                                        <p className={`text-xs ${
                                                            formData.servicios_incluidos.internet ? 'text-green-600' : 'text-gray-500'
                                                        }`}>Conexión a internet</p>
                                                    </div>
                                                </div>
                                                
                                                {/* Teléfono */}
                                                <div className={`flex items-center p-3 border-2 rounded-lg cursor-pointer transition-all ${
                                                    formData.servicios_incluidos.telefono 
                                                        ? 'border-green-500 bg-green-50' 
                                                        : 'border-gray-300 bg-gray-50 hover:border-gray-400'
                                                }`}
                                                onClick={() => {
                                                    const serviciosSeleccionados = Object.values(formData.servicios_incluidos).filter(Boolean).length;
                                                    const maxServicios = parseInt(formData.cantidad_productos);
                                                    
                                                    // Si está seleccionado, permitir deseleccionar
                                                    if (formData.servicios_incluidos.telefono) {
                                                        setFormData({
                                                            ...formData,
                                                            servicios_incluidos: {
                                                                ...formData.servicios_incluidos,
                                                                telefono: false
                                                            }
                                                        });
                                                    }
                                                    // Si no está seleccionado, verificar límite
                                                    else if (serviciosSeleccionados < maxServicios) {
                                                        setFormData({
                                                            ...formData,
                                                            servicios_incluidos: {
                                                                ...formData.servicios_incluidos,
                                                                telefono: true
                                                            }
                                                        });
                                                    }
                                                }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.servicios_incluidos.telefono}
                                                        onChange={() => {}} // Manejado por el onClick del div
                                                        className="mr-3 h-4 w-4 text-green-600"
                                                    />
                                                    <div>
                                                        <span className={`text-sm font-semibold ${
                                                            formData.servicios_incluidos.telefono ? 'text-green-800' : 'text-gray-600'
                                                        }`}>📞 Teléfono</span>
                                                        <p className={`text-xs ${
                                                            formData.servicios_incluidos.telefono ? 'text-green-600' : 'text-gray-500'
                                                        }`}>Línea telefónica</p>
                                                    </div>
                                                </div>
                                                
                                                {/* TV */}
                                                <div className={`flex items-center p-3 border-2 rounded-lg cursor-pointer transition-all ${
                                                    formData.servicios_incluidos.tv 
                                                        ? 'border-green-500 bg-green-50' 
                                                        : 'border-gray-300 bg-gray-50 hover:border-gray-400'
                                                }`}
                                                onClick={() => {
                                                    const serviciosSeleccionados = Object.values(formData.servicios_incluidos).filter(Boolean).length;
                                                    const maxServicios = parseInt(formData.cantidad_productos);
                                                    
                                                    // Si está seleccionado, permitir deseleccionar
                                                    if (formData.servicios_incluidos.tv) {
                                                        setFormData({
                                                            ...formData,
                                                            servicios_incluidos: {
                                                                ...formData.servicios_incluidos,
                                                                tv: false
                                                            }
                                                        });
                                                    }
                                                    // Si no está seleccionado, verificar límite
                                                    else if (serviciosSeleccionados < maxServicios) {
                                                        setFormData({
                                                            ...formData,
                                                            servicios_incluidos: {
                                                                ...formData.servicios_incluidos,
                                                                tv: true
                                                            }
                                                        });
                                                    }
                                                }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.servicios_incluidos.tv}
                                                        onChange={() => {}} // Manejado por el onClick del div
                                                        className="mr-3 h-4 w-4 text-green-600"
                                                    />
                                                    <div>
                                                        <span className={`text-sm font-semibold ${
                                                            formData.servicios_incluidos.tv ? 'text-green-800' : 'text-gray-600'
                                                        }`}>📺 TV</span>
                                                        <p className={`text-xs ${
                                                            formData.servicios_incluidos.tv ? 'text-green-600' : 'text-gray-500'
                                                        }`}>Televisión digital</p>
                                                    </div>
                                                </div>
                                            </div>
                                            
                                            {/* Indicador de servicios seleccionados */}
                                            <div className="mt-2 text-sm text-gray-600">
                                                Servicios seleccionados: {Object.values(formData.servicios_incluidos).filter(Boolean).length} de {formData.cantidad_productos}
                                            </div>
                                        </div>
                                     </>
                                 )}
                            </div>

                            {/* Campos específicos según tipo de plan */}
                            {formData.tipo_plan === 'hogar' && (
                                <div className="mt-4">
                                    <h3 className="text-lg font-semibold mb-3 text-blue-600">Características del Plan Hogar</h3>
                                    
                                    {/* Sección Internet - Solo si está seleccionado */}
                                    {formData.servicios_incluidos.internet && (
                                        <div className="mb-6 p-4 border border-green-200 rounded-lg bg-green-50">
                                            <h4 className="text-md font-semibold mb-3 text-green-700">📡 Internet</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    Velocidad de Subida (Mbps)
                                                </label>
                                                <input
                                                    type="number"
                                                    value={formData.velocidad_subida}
                                                    onChange={(e) => setFormData({...formData, velocidad_subida: e.target.value})}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    Velocidad de Bajada (Mbps)
                                                </label>
                                                <input
                                                    type="number"
                                                    value={formData.velocidad_bajada}
                                                    onChange={(e) => setFormData({...formData, velocidad_bajada: e.target.value})}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                />
                                            </div>
                                        </div>
                                        </div>
                                    )}

                                    {/* Sección Teléfono - Habilitada si está seleccionado */}
                                    {formData.servicios_incluidos.telefono && (
                                        <div className="mb-6 p-4 border border-green-200 rounded-lg bg-green-50">
                                            <h4 className="text-md font-semibold mb-3 text-green-700">📞 Teléfono</h4>
                                            <div className="grid grid-cols-1 gap-4">
                                                <div>
                                                    <label className="block text-sm font-bold text-black mb-1">
                                                        Plan Telefónico
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={formData.plan_telefonico}
                                                        onChange={(e) => setFormData({...formData, plan_telefonico: e.target.value || 'telefono'})}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                        placeholder="telefono"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Sección TV - Habilitada si está seleccionado */}
                                    {formData.servicios_incluidos.tv && (
                                        <div className="mb-6 p-4 border border-green-200 rounded-lg bg-green-50">
                                            <h4 className="text-md font-semibold mb-3 text-green-700">📺 TV</h4>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        Plan TV
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={formData.plan_tv || ''}
                                                        onChange={(e) => setFormData({...formData, plan_tv: e.target.value})}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                        placeholder="Ej: TV Básico, TV Premium"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        Canales de TV
                                                    </label>
                                                    <input
                                                        type="number"
                                                        value={formData.canales_tv}
                                                        onChange={(e) => setFormData({...formData, canales_tv: e.target.value})}
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                    />
                                                </div>
                                                <div className="flex items-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.decodificador}
                                                        onChange={(e) => setFormData({...formData, decodificador: e.target.checked})}
                                                        className="mr-2"
                                                    />
                                                    <label className="text-sm font-medium text-gray-700">
                                                        Incluye Decodificador
                                                    </label>
                                                </div>
                                                <div className="md:col-span-2">
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        Canales Premium Incluidos
                                                    </label>
                                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-gray-50 rounded-lg border border-gray-200 max-h-48 overflow-y-auto">
                                                        {canalesStreaming.filter(canal => canal.estado === 'activo').map((canal) => {
                                                            const isSelected = selectedStreamingChannels.includes(canal.nombre_canal);
                                                            return (
                                                                <div
                                                                    key={canal.id}
                                                                    onClick={() => {
                                                                        const newSelection = isSelected 
                                                                            ? selectedStreamingChannels.filter(ch => ch !== canal.nombre_canal)
                                                                            : [...selectedStreamingChannels, canal.nombre_canal];
                                                                        setSelectedStreamingChannels(newSelection);
                                                                        setFormData(prev => ({
                                                                            ...prev,
                                                                            streaming: newSelection.join(', ')
                                                                        }));
                                                                    }}
                                                                    className={`
                                                                        relative p-2 rounded-lg border-2 cursor-pointer transition-all duration-200 hover:shadow-md
                                                                        ${
                                                                            isSelected 
                                                                                ? 'border-green-500 bg-green-50 shadow-sm' 
                                                                                : 'border-gray-300 bg-white hover:border-gray-400'
                                                                        }
                                                                    `}
                                                                >
                                                                    {/* Indicador visual de selección */}
                                                                    <div className={`
                                                                        absolute top-1 right-1 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all
                                                                        ${
                                                                            isSelected 
                                                                                ? 'border-green-500 bg-green-500' 
                                                                                : 'border-gray-300 bg-white'
                                                                        }
                                                                    `}>
                                                                        {isSelected && (
                                                                            <svg className="w-2 h-2 text-white" fill="currentColor" viewBox="0 0 20 20">
                                                                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                                            </svg>
                                                                        )}
                                                                    </div>

                                                                    {/* Logo del canal */}
                                                                    <div className="flex flex-col items-center text-center">
                                                                        <div className="w-6 h-6 mb-1 flex items-center justify-center">
                                                                            {canal.imagen_url ? (
                                                                                <img
                                                                                    src={canal.imagen_url}
                                                                                    alt={canal.nombre_canal}
                                                                                    className="w-5 h-5 object-contain rounded"
                                                                                    onError={(e) => {
                                                                                        e.target.src = '/uploads/canales/default-channel.png';
                                                                                    }}
                                                                                />
                                                                            ) : (
                                                                                <div className={`
                                                                                    w-5 h-5 rounded flex items-center justify-center text-xs font-bold
                                                                                    ${
                                                                                        isSelected 
                                                                                            ? 'bg-green-200 text-green-800' 
                                                                                            : 'bg-gray-200 text-gray-600'
                                                                                    }
                                                                                `}>
                                                                                    {canal.nombre_canal.substring(0, 2).toUpperCase()}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                        
                                                                        <span className={`
                                                                            text-xs font-medium text-center leading-tight
                                                                            ${
                                                                                isSelected 
                                                                                    ? 'text-green-800' 
                                                                                    : 'text-gray-700'
                                                                            }
                                                                        `}>
                                                                            {canal.nombre_canal}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                        
                                                        {canalesStreaming.filter(canal => canal.estado === 'activo').length === 0 && (
                                                            <div className="col-span-full text-center py-4 text-gray-500">
                                                                No hay canales premium disponibles
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    {selectedStreamingChannels.length > 0 && (
                                                        <div className="mt-2 p-2 bg-blue-50 rounded-md">
                                                            <p className="text-sm text-blue-800">
                                                                <span className="font-semibold">{selectedStreamingChannels.length}</span> canales seleccionados: {selectedStreamingChannels.join(', ')}
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {formData.tipo_plan === 'movil' && (
                                <div className="mt-4">
                                    <h3 className="text-lg font-semibold mb-3 text-green-600">Características del Plan Móvil</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Internet (GB)
                                            </label>
                                            <input
                                                type="number"
                                                value={formData.internet}
                                                onChange={(e) => setFormData({...formData, internet: e.target.value})}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Minutos
                                            </label>
                                            <input
                                                type="number"
                                                value={formData.minutos}
                                                onChange={(e) => setFormData({...formData, minutos: e.target.value})}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Mensajes (SMS)
                                            </label>
                                            <input
                                                type="number"
                                                value={formData.mensajes}
                                                onChange={(e) => setFormData({...formData, mensajes: e.target.value})}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Redes Sociales
                                            </label>
                                            <input
                                                type="text"
                                                value={formData.redes_sociales}
                                                onChange={(e) => setFormData({...formData, redes_sociales: e.target.value})}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                placeholder="Ej: Facebook, Instagram, WhatsApp"
                                            />
                                        </div>
                                        <div className="flex items-center">
                                            <input
                                                type="checkbox"
                                                checked={formData.larga_distancia}
                                                onChange={(e) => setFormData({...formData, larga_distancia: e.target.checked})}
                                                className="mr-2"
                                            />
                                            <label className="text-sm font-medium text-gray-700">
                                                Incluye Larga Distancia
                                            </label>
                                        </div>
                                        <div className="flex items-center">
                                            <input
                                                type="checkbox"
                                                checked={formData.roaming}
                                                onChange={(e) => setFormData({...formData, roaming: e.target.checked})}
                                                className="mr-2"
                                            />
                                            <label className="text-sm font-medium text-gray-700">
                                                Incluye Roaming
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Sección Vencimiento/Promo */}
                            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mt-6">
                                <div className="mb-3">
                                    <label className="flex items-center space-x-3 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={formData.tiene_vencimiento}
                                            onChange={(e) => {
                                                setFormData({ 
                                                    ...formData, 
                                                    tiene_vencimiento: e.target.checked,
                                                    fecha_limite: e.target.checked ? formData.fecha_limite : ''
                                                });
                                            }}
                                            className="w-5 h-5 text-blue-600 bg-white border-2 border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
                                        />
                                        <div className="flex items-center space-x-2">
                                            <span className="text-lg">⏰</span>
                                            <span className="text-sm font-semibold text-gray-800">
                                                Este plan tiene vencimiento o es promocional
                                            </span>
                                        </div>
                                    </label>
                                    <p className="text-xs text-gray-500 ml-8 mt-1">
                                        Activa esta opción si el plan tiene fecha de expiración
                                    </p>
                                </div>

                                {/* Fecha Límite - Solo si tiene vencimiento */}
                                {formData.tiene_vencimiento && (
                                    <div className="mt-4 p-3 bg-white rounded-md border border-blue-200 shadow-sm">
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            <span className="flex items-center space-x-2">
                                                <span className="text-blue-600">📅</span>
                                                <span>Fecha de Vencimiento</span>
                                            </span>
                                        </label>
                                        <input
                                            type="date"
                                            value={formData.fecha_limite}
                                            onChange={(e) => setFormData({...formData, fecha_limite: e.target.value})}
                                            className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-800 transition-all duration-200"
                                            min={new Date().toISOString().split('T')[0]}
                                        />
                                        <p className="text-xs text-gray-500 mt-1">
                                            Selecciona la fecha en que expira este plan
                                        </p>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowModal(false);
                                        resetForm();
                                    }}
                                    className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                                >
                                    {editingPlan ? 'Actualizar' : 'Crear'} Plan
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal para gestión de canales premium */}
            <CanalesPremiumModal
                isOpen={showStreamingModal}
                onClose={() => {
                    setShowStreamingModal(false);
                    setEditingStreamingChannel(null);
                    setStreamingChannelForm({ nombre_canal: '', estado: 'activo' });
                }}
                canalesStreaming={canalesStreaming}
                onRefresh={fetchCanalesStreaming}
                editingChannel={editingStreamingChannel}
                onEditComplete={() => {
                    setEditingStreamingChannel(null);
                    setStreamingChannelForm({ nombre_canal: '', estado: 'activo' });
                }}
            />

            {/* Modal de Planes Claro */}
            {showClaroPlansModal && (
                <div className="select-none fixed inset-0 flex justify-center items-center z-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
                        <div className="flex justify-between items-center p-6 border-b border-gray-200">
                            <div className="flex items-center space-x-3">
                                <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                                    <span className="text-red-600 font-bold text-sm">C</span>
                                </div>
                                <h2 className="text-xl font-bold text-gray-900">Planes Claro</h2>
                            </div>
                            <button
                                onClick={() => setShowClaroPlansModal(false)}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        
                        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
                            {loadingClaroPlans ? (
                                <div className="flex items-center justify-center py-12">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
                                    <span className="ml-3 text-gray-600">Cargando planes...</span>
                                </div>
                            ) : (
                                <>
                                    {/* Filtros */}
                                    <div className="text-gray-900 mb-6 grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Filtrar por nombre
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Buscar plan..."
                                            value={claroFilters.nombre}
                                            onChange={(e) => setClaroFilters({...claroFilters, nombre: e.target.value})}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Filtrar por tipo
                                        </label>
                                        <select
                                            value={claroFilters.tipo}
                                            onChange={(e) => setClaroFilters({...claroFilters, tipo: e.target.value})}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                                        >
                                            <option value="">Todos los tipos</option>
                                            <option value="HFC">HFC</option>
                                            <option value="FTTH">FTTH</option>
                                            <option value="DEF">DEF</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Precio máximo
                                        </label>
                                        <input
                                            type="number"
                                            placeholder="Ej: 50000"
                                            value={claroFilters.precio}
                                            onChange={(e) => setClaroFilters({...claroFilters, precio: e.target.value})}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                                        />
                                    </div>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th 
                                                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                                                    onClick={() => handleClaroSort('nombre')}
                                                >
                                                    <div className="flex items-center space-x-1">
                                                        <span>Plan</span>
                                                        {claroSortConfig.key === 'nombre' && (
                                                            <span className="text-red-600">
                                                                {claroSortConfig.direction === 'asc' ? '↑' : '↓'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </th>
                                                <th 
                                                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                                                    onClick={() => handleClaroSort('precio')}
                                                >
                                                    <div className="flex items-center space-x-1">
                                                        <span>Precio</span>
                                                        {claroSortConfig.key === 'precio' && (
                                                            <span className="text-red-600">
                                                                {claroSortConfig.direction === 'asc' ? '↑' : '↓'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    Cantidad Producto
                                                </th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    Velocidad
                                                </th>
                                                <th 
                                                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                                                    onClick={() => handleClaroSort('tipoDisponibilidad')}
                                                >
                                                    <div className="flex items-center space-x-1">
                                                        <span>Tipo</span>
                                                        {claroSortConfig.key === 'tipoDisponibilidad' && (
                                                            <span className="text-red-600">
                                                                {claroSortConfig.direction === 'asc' ? '↑' : '↓'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    Streaming
                                                </th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    Acciones
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {filteredClaroPlans.map((plan) => (
                                                <tr key={plan.id} className="hover:bg-gray-50 transition-colors">
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div>
                                                            <div className="text-sm font-medium text-gray-900">
                                                                {plan.nombre}
                                                            </div>
                                                            <div className="text-sm text-gray-500">
                                                                {plan.descripcion}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="text-sm font-medium text-gray-900">
                                                            {formatCurrency(plan.precio)}
                                                        </div>
                                                        {plan.precioTachado && (
                                                            <div className="text-sm text-gray-500 line-through">
                                                                {formatCurrency(parseInt(plan.precioTachado))}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="text-sm text-gray-900">
                                                            <div className="font-medium">{plan.textosCaja || 'N/A'}</div>
                                                            <div className="text-xs text-gray-500">
                                                                {getCantidadProductos(plan.textosCaja)} Producto{getCantidadProductos(plan.textosCaja) !== '1' ? 's' : ''}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                        <div>
                                                            {plan.velocidadBajada && (
                                                                <div className="flex items-center">
                                                                    <span className="text-green-600">↓</span>
                                                                    <span className="ml-1">{plan.velocidadBajada}</span>
                                                                </div>
                                                            )}
                                                            {plan.velocidadSubida && (
                                                                <div className="flex items-center">
                                                                    <span className="text-blue-600">↑</span>
                                                                    <span className="ml-1">{plan.velocidadSubida}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                                                            {plan.tipoDisponibilidad}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                        <div className="max-w-32 truncate" title={plan.streaming}>
                                                            {plan.streaming || 'N/A'}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                                        <div className="flex space-x-2">
                                                            <button
                                                                onClick={() => copyPlanData(plan)}
                                                                className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded-md text-xs font-medium transition-colors flex items-center space-x-1"
                                                                title="Copiar datos del plan al formulario"
                                                            >
                                                                <span>📋</span>
                                                                <span>Copiar</span>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    
                                    {filteredClaroPlans.length === 0 && claroPlansData.length > 0 && (
                                        <div className="text-center py-12">
                                            <p className="text-gray-500">No se encontraron planes que coincidan con los filtros</p>
                                            <button
                                                onClick={() => setClaroFilters({ nombre: '', tipo: '', precio: '' })}
                                                className="mt-2 text-red-600 hover:text-red-800 text-sm underline"
                                            >
                                                Limpiar filtros
                                            </button>
                                        </div>
                                    )}
                                    
                                    {claroPlansData.length === 0 && (
                                        <div className="text-center py-12">
                                            <p className="text-gray-500">No se encontraron planes disponibles</p>
                                        </div>
                                    )}
                                </div>
                                </>
                            )}
                        </div>
                        
                        <div className="flex justify-between items-center p-6 border-t border-gray-200">
                            <div className="text-sm text-gray-600">
                                Mostrando {filteredClaroPlans.length} de {claroPlansData.length} planes
                            </div>
                            <button
                                onClick={() => setShowClaroPlansModal(false)}
                                className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}


        </AuthGuard>
    );
}