'use client';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { formatRut, validateRut } from '../../../../../lib/rutUtils';
import axios from 'axios';
import Swal from 'sweetalert2';
import { useAuth } from '../../../context/AuthContext'; // Importar useAuth
import dynamic from 'next/dynamic';

// Importar MapSelectorMapLibre dinámicamente para evitar problemas de SSR
const MapSelector = dynamic(() => import('../../../components/MapSelectorMapLibre'), {
  ssr: false,
  loading: () => <p>Cargando mapa...</p>
});

export default function SolicitudContratacion() {
    const router = useRouter();
    const { user } = useAuth(); // Obtener usuario logueado
    const [loading, setLoading] = useState(false);
    const [regionesComunas, setRegionesComunas] = useState([]);
    const [planesDisponibles, setPlanesDisponibles] = useState([]);
    const [planSeleccionado, setPlanSeleccionado] = useState(null);
    const [clienteEncontrado, setClienteEncontrado] = useState(false);
    const [isMapOpen, setIsMapOpen] = useState(false);
    
    // Estado inicial completo para evitar errores de componentes controlados
    const initialFormData = {
        rut_cliente: '',
        cantidad_productos_vendidos: '',
        velocidad_internet: '',
        plan_tv: '',
        plan_telefonia: '',
        direccion_correo: '',
        nombre_cliente: '',
        email_cliente: '',
        email: '',
        celular_contacto: '',
        telefono_secundario: '',
        comuna: '',
        direccion_completa: '',
        numero_casa: '',
        depto_oficina_letra: '',
        region_venta: '',
        canales_premium: '',
        portabilidad_numero_fijo: '',
        cantidad_decodificadores: '',
        proveedor: 'CLARO',
        id_plan: '',
        plan_contratar: '',
        streaming_tv: '',
        creado_por: user?.userId || null // Usar ID del usuario logueado
    };
    
    const [formData, setFormData] = useState(initialFormData);

    // Actualizar creado_por cuando el usuario esté disponible
    useEffect(() => {
        if (user?.userId) {
            setFormData(prev => ({
                ...prev,
                creado_por: user.userId
            }));
        }
    }, [user]);

    // Cargar regiones y comunas
    const fetchRegionesComunas = useCallback(async () => {
        try {
            const response = await axios.get('/api/administracion/comunas');
            setRegionesComunas(response.data);
        } catch (error) {
            console.error('Error al cargar regiones y comunas:', error);
        }
    }, []);

    // Cargar planes por proveedor
    const fetchPlanes = useCallback(async (proveedor) => {
        try {
            const response = await axios.get(`/api/servicios/planes?tipo_plan=hogar`);
            // Filtrar por proveedor
            const planesFiltrados = response.data.filter(plan => 
                plan.proveedor && plan.proveedor.toLowerCase() === proveedor.toLowerCase()
            );
            setPlanesDisponibles(planesFiltrados);
        } catch (error) {
            console.error('Error al cargar planes:', error);
            setPlanesDisponibles([]);
        }
    }, []);

    // Buscar cliente por RUT - CORREGIDO para auto-cargar región y comuna
    const buscarClientePorRut = useCallback(async (rut) => {
        if (!rut || rut.length < 8) {
            setClienteEncontrado(false);
            return;
        }

        try {
            const response = await axios.get(`/api/clientes/clientes/check-rut?rut=${rut}`);
            if (response.data.exists) {
                const cliente = response.data.cliente;
                
                // Si no tenemos las regiones cargadas aún, cargarlas primero
                let regionesComunasActuales = regionesComunas;
                if (Object.keys(regionesComunasActuales).length === 0) {
                    try {
                        const regionesResponse = await axios.get('/api/administracion/comunas');
                        regionesComunasActuales = regionesResponse.data;
                        setRegionesComunas(regionesComunasActuales);
                    } catch (error) {
                        console.error('Error al cargar regiones:', error);
                    }
                }
                
                // Cargar región y comuna del cliente directamente
                let regionValida = cliente.region || '';
                let comunaValida = cliente.comuna || '';
                
                console.log('Datos del cliente:', { region: cliente.region, comuna: cliente.comuna });
                console.log('Regiones disponibles:', Object.keys(regionesComunasActuales));
                
                // Validación más flexible: solo verificar si la región existe en el catálogo
                if (regionValida && !regionesComunasActuales[regionValida]) {
                    console.log('Buscando región similar para:', regionValida);
                    // Si la región no existe exactamente, buscar una similar
                    const regionSimilar = Object.keys(regionesComunasActuales).find(r => 
                        r.toLowerCase().includes(regionValida.toLowerCase()) || 
                        regionValida.toLowerCase().includes(r.toLowerCase())
                    );
                    if (regionSimilar) {
                        console.log('Región similar encontrada:', regionSimilar);
                        regionValida = regionSimilar;
                        // Mantener la comuna original del cliente
                        console.log('Manteniendo comuna original del cliente:', comunaValida);
                    } else {
                        console.log('No se encontró región similar, manteniendo datos originales');
                        // Mantener los datos originales del cliente
                    }
                } else {
                    console.log('Región válida encontrada:', regionValida);
                    console.log('Manteniendo comuna del cliente:', comunaValida);
                }
                
                console.log('Actualizando formData con:', { regionValida, comunaValida });
                setFormData(prev => ({
                    ...prev,
                    nombre_cliente: cliente.nombre || '',
                    direccion_correo: cliente.email_contacto || '',
                    email_cliente: cliente.email_contacto || '',
                    email: cliente.email_contacto || '',
                    celular_contacto: cliente.telefono_contacto || '',
                    direccion_completa: cliente.direccion || '',
                    numero_casa: cliente.numero_casa || '',
                    depto_oficina_letra: cliente.depto_oficina_letra || '',
                    region_venta: regionValida,
                    comuna: comunaValida
                }));
                console.log('FormData actualizado');
                setClienteEncontrado(true);
                
                // Mostrar mensaje de éxito
                if (regionValida && comunaValida) {
                    Swal.fire({
                        title: 'Cliente Encontrado',
                        text: `Cliente cargado con región: ${regionValida}, comuna: ${comunaValida}`,
                        icon: 'success',
                        timer: 3000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end'
                    });
                } else if (regionValida) {
                    Swal.fire({
                        title: 'Cliente Encontrado',
                        text: `Cliente cargado con región: ${regionValida}. Seleccione la comuna.`,
                        icon: 'info',
                        timer: 3000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end'
                    });
                }
            } else {
                setClienteEncontrado(false);
            }
        } catch (error) {
            console.error('Error al buscar cliente:', error);
            setClienteEncontrado(false);
        }
    }, [regionesComunas]);

    useEffect(() => {
        fetchRegionesComunas();
        fetchPlanes('CLARO');
    }, [fetchRegionesComunas, fetchPlanes]);

    // Obtener regiones únicas
    const uniqueRegions = useMemo(() => {
        return Object.keys(regionesComunas).sort();
    }, [regionesComunas]);

    // Obtener comunas disponibles para la región seleccionada
    const availableComunas = useMemo(() => {
        if (!formData.region_venta || !regionesComunas[formData.region_venta]) {
            return [];
        }
        return [...new Set(regionesComunas[formData.region_venta])].sort();
    }, [formData.region_venta, regionesComunas]);

    // Efecto para validar comuna - CORREGIDO para cargar correctamente
    useEffect(() => {
        // Solo procesar si tenemos región, comunas disponibles y una comuna del cliente
        if (formData.region_venta && formData.comuna && availableComunas.length > 0 && clienteEncontrado) {
            console.log('Validando comuna del cliente:', {
                comunaCliente: formData.comuna,
                regionCliente: formData.region_venta,
                comunasDisponibles: availableComunas
            });
            
            // Buscar comuna exacta (insensible a mayúsculas)
            const comunaExacta = availableComunas.find(c => 
                c.toLowerCase().trim() === formData.comuna.toLowerCase().trim()
            );
            
            if (comunaExacta) {
                console.log('Comuna exacta encontrada:', comunaExacta);
                // Si la comuna es exacta pero diferente en formato, actualizarla
                if (formData.comuna !== comunaExacta) {
                    setFormData(prev => ({ ...prev, comuna: comunaExacta }));
                }
            } else {
                // Buscar comuna similar (más flexible para clientes cargados)
                const comunaSimilar = availableComunas.find(c => {
                    const comunaCliente = formData.comuna.toLowerCase().trim();
                    const comunaDisponible = c.toLowerCase().trim();
                    
                    // Verificar coincidencias parciales en ambas direcciones
                    return comunaDisponible.includes(comunaCliente) || 
                           comunaCliente.includes(comunaDisponible) ||
                           // Verificar sin acentos y caracteres especiales
                           comunaDisponible.normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(
                               comunaCliente.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                           );
                });
                
                if (comunaSimilar) {
                    console.log('Ajustando comuna del cliente:', formData.comuna, '→', comunaSimilar);
                    setFormData(prev => ({ ...prev, comuna: comunaSimilar }));
                } else {
                    console.log('Comuna del cliente no encontrada en lista, manteniendo valor original:', formData.comuna);
                    // Para clientes existentes, mantener la comuna original aunque no esté en la lista
                    // Esto permite que se muestre en el select como opción personalizada
                }
            }
        }
        
        // Para entrada manual (no cliente encontrado), validar más estrictamente
        if (formData.region_venta && formData.comuna && availableComunas.length > 0 && !clienteEncontrado) {
            const comunaExacta = availableComunas.find(c => 
                c.toLowerCase().trim() === formData.comuna.toLowerCase().trim()
            );
            
            if (!comunaExacta) {
                // Buscar coincidencia similar para entrada manual
                const comunaSimilar = availableComunas.find(c => 
                    c.toLowerCase().includes(formData.comuna.toLowerCase()) ||
                    formData.comuna.toLowerCase().includes(c.toLowerCase())
                );
                
                if (!comunaSimilar) {
                    console.log('Comuna no encontrada en lista disponible, limpiando:', formData.comuna);
                    setFormData(prev => ({ ...prev, comuna: '' }));
                }
            }
        }
    }, [formData.region_venta, formData.comuna, availableComunas, clienteEncontrado]);

    // Estado para manejar canales premium del plan seleccionado
    const [canalesPremiumInfo, setCanalesPremiumInfo] = useState([]);
    const [loadingChannels, setLoadingChannels] = useState(false);
    
    const canalesPremiumPlan = useMemo(() => {
        if (!planSeleccionado || !planSeleccionado.streaming) return [];
        
        if (Array.isArray(planSeleccionado.streaming)) return planSeleccionado.streaming;
        return planSeleccionado.streaming.split(',').map(c => c.trim()).filter(Boolean);
    }, [planSeleccionado]);
    
    // Función para obtener información de canales premium con imágenes
    const fetchCanalesInfo = useCallback(async (canalesNombres) => {
        if (!canalesNombres || canalesNombres.length === 0) {
            setCanalesPremiumInfo([]);
            return;
        }
        
        setLoadingChannels(true);
        try {
            const response = await axios.get('/api/servicios/planes/canales?estado=activo');
            const todosCanales = response.data;
            
            // Filtrar solo los canales que están en el plan
            const canalesDelPlan = todosCanales.filter(canal => 
                canalesNombres.some(nombre => 
                    nombre.toLowerCase().includes(canal.nombre_canal.toLowerCase()) ||
                    canal.nombre_canal.toLowerCase().includes(nombre.toLowerCase())
                )
            );
            
            setCanalesPremiumInfo(canalesDelPlan);
        } catch (error) {
            console.error('Error al obtener información de canales:', error);
            setCanalesPremiumInfo([]);
        } finally {
            setLoadingChannels(false);
        }
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        let formattedValue = value;

        // Formatear RUT
        if (name === 'rut_cliente') {
            formattedValue = formatRut(value);
            // Buscar cliente automáticamente cuando el RUT sea válido
            if (validateRut(formattedValue)) {
                buscarClientePorRut(formattedValue);
            } else {
                setClienteEncontrado(false);
            }
        }

        setFormData(prev => ({
            ...prev,
            [name]: formattedValue
        }));
    };

    // Manejar cambio de proveedor
    const handleProveedorChange = (e) => {
        const proveedor = e.target.value;
        setFormData(prev => ({
            ...prev,
            proveedor: proveedor,
            id_plan: '',
            plan_contratar: '',
            velocidad_internet: ''
        }));
        fetchPlanes(proveedor);
        setPlanSeleccionado(null);
    };

    // Manejar selección de plan - CORREGIDO
    const handlePlanChange = (e) => {
        const planId = e.target.value;
        
        if (!planId) {
            setFormData(prev => ({
                    ...prev,
                    id_plan: '',
                    plan_contratar: '',
                    velocidad_internet: '',
                    plan_tv: '',
                    plan_telefonia: '',
                    canales_premium: '',
                    streaming_tv: '',
                    cantidad_productos_vendidos: '',
                    cantidad_decodificadores: '',
                    portabilidad_numero_fijo: ''
                }));
            setPlanSeleccionado(null);
            setCanalesPremiumInfo([]);
            return;
        }
        const plan = planesDisponibles.find(p => p.id.toString() === planId);
        if (plan) {
            Swal.fire({
                title: 'Plan Seleccionado',
                text: `Se ha seleccionado el plan: ${plan.nombre_plan}`,
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end'
            });
            // Canales premium y streaming según el plan
            let canalesPremium = '';
            let streamingTv = '';
            if (plan.canales_premium) {
                canalesPremium = plan.canales_premium;
            }
            if (plan.streaming_tv) {
                streamingTv = plan.streaming_tv;
            }
            setFormData(prev => ({
                ...prev,
                id_plan: planId,
                plan_contratar: plan.nombre_plan || plan.plan_contratar || '',
                velocidad_internet: plan.velocidad_bajada || plan.velocidad_internet || '',
                plan_tv: plan.plan_tv || (plan.incluye_tv ? 'Plan TV Incluido' : 'Sin TV'),
                plan_telefonia: plan.plan_telefonico || plan.plan_telefonia || (plan.incluye_telefonia ? 'Plan Telefonía Incluido' : 'Sin Telefonía'),
                canales_premium: '', // Se seleccionan visualmente
                streaming_tv: streamingTv,
                cantidad_productos_vendidos: plan.cantidad_productos || '1',
                cantidad_decodificadores: plan.decodificador ? '1' : '',
                // Si el plan tiene región y comuna sugeridas, setearlas
                ...(plan.region_venta ? { region_venta: plan.region_venta } : {}),
                ...(plan.comuna ? { comuna: plan.comuna } : {})
            }));
            setPlanSeleccionado(plan);
            // Cargar información de canales premium
            if (plan.streaming) {
                const canalesArray = Array.isArray(plan.streaming) ? plan.streaming : plan.streaming.split(',').map(c => c.trim()).filter(Boolean);
                fetchCanalesInfo(canalesArray);
            } else {
                setCanalesPremiumInfo([]);
            }
        }
    };

    const handleRegionChange = (e) => {
        const { value } = e.target;
        setFormData(prev => ({
            ...prev,
            region_venta: value,
            comuna: '' // Limpiar comuna cuando cambia la región
        }));
    };

    const handleComunaChange = (e) => {
        const { value } = e.target;
        setFormData(prev => ({
            ...prev,
            comuna: value
        }));
        
        // Log para debugging
        console.log('Comuna seleccionada:', value);
    };

    // Funciones para manejar el mapa
    const handleOpenMap = () => {
        if (!formData.region_venta || !formData.comuna) {
            Swal.fire({
                title: 'Información requerida',
                text: 'Por favor seleccione primero la región y comuna antes de abrir el mapa.',
                icon: 'warning',
                confirmButtonText: 'OK'
            });
            return;
        }
        setIsMapOpen(true);
    };

    const handleCloseMap = () => {
        setIsMapOpen(false);
    };

    const handleLocationSelect = (locationData) => {
        // Verificar que la ubicación esté en la misma región y comuna
        const selectedAddress = locationData.address.toLowerCase();
        const currentRegion = formData.region_venta.toLowerCase();
        const currentComuna = formData.comuna.toLowerCase();
        
        // Validación básica - esto podría mejorarse con geocoding más preciso
        if (selectedAddress.includes(currentComuna) || selectedAddress.includes(currentRegion)) {
            // Construir dirección base sin número de casa
            let direccionBase = locationData.address;
            let numeroCasaDetectado = '';
            
            // Si tenemos componentes de dirección estructurados, usar esos datos
            if (locationData.components) {
                const { street, number, neighborhood, city, region } = locationData.components;
                
                // Guardar el número de casa detectado por separado
                numeroCasaDetectado = number || '';
                
                // Construir dirección sin el número
                if (street) {
                    direccionBase = street;
                    if (neighborhood) {
                        direccionBase += `, ${neighborhood}`;
                    }
                    if (city) {
                        direccionBase += `, ${city}`;
                    }
                    if (region) {
                        direccionBase += `, ${region}`;
                    }
                }
            }
            
            // Preservar el número de casa existente si ya hay uno, sino usar el detectado
            const numeroCasaFinal = formData.numero_casa || numeroCasaDetectado;
            
            setFormData(prev => ({
                ...prev,
                direccion_completa: direccionBase,
                numero_casa: numeroCasaFinal
            }));
            
            let mensaje = 'La dirección ha sido actualizada con la ubicación seleccionada.';
            if (formData.numero_casa) {
                mensaje = `Dirección actualizada. Se mantuvo el número de casa: ${formData.numero_casa}`;
            } else if (numeroCasaDetectado) {
                mensaje = `Dirección actualizada. Número de casa detectado: ${numeroCasaDetectado}`;
            }
            
            Swal.fire({
                title: 'Ubicación seleccionada',
                text: mensaje,
                icon: 'success',
                timer: 3000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end'
            });
        } else {
            Swal.fire({
                title: 'Ubicación no válida',
                text: `La ubicación seleccionada debe estar en ${formData.comuna}, ${formData.region_venta}.`,
                icon: 'error',
                confirmButtonText: 'OK'
            });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            // Validar que el usuario esté logueado
            if (!user?.userId) {
                alert('Error: No se pudo identificar el usuario logueado');
                setLoading(false);
                return;
            }

            // Validar RUT
            if (!validateRut(formData.rut_cliente)) {
                alert('El RUT ingresado no es válido');
                setLoading(false);
                return;
            }

            // Validar campos obligatorios
            const requiredFields = [
                'rut_cliente', 'cantidad_productos_vendidos', 'nombre_cliente', 
                'celular_contacto', 'comuna', 'direccion_completa', 'region_venta', 'plan_contratar'
            ];

            for (const field of requiredFields) {
                if (!formData[field]) {
                    alert(`El campo ${field.replace('_', ' ')} es obligatorio`);
                    setLoading(false);
                    return;
                }
            }

            const response = await fetch('/api/contrataciones/solicitud', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ...formData,
                    marca_temporal: new Date().toISOString(),
                    estado: 'PENDIENTE BACK',
                    creado_por: user.userId // Usar ID del usuario logueado
                }),
            });

            if (response.ok) {
                const result = await response.json();
                
                // Actualizar información del cliente
                try {
                    await fetch('/api/clientes/clientes/upsert', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            rut: formData.rut_cliente || '',
                            nombre: formData.nombre_cliente || '',
                            telefono_contacto: formData.celular_contacto || '',
                            email_contacto: formData.email || '',
                            region: formData.region_venta || '',
                            comuna: formData.comuna || '',
                            direccion: formData.direccion_completa || '',
                            numero_casa: formData.numero_casa || '',
                            depto_oficina_letra: formData.depto_oficina_letra || '',
                            nacimiento: null,
                            sexo: null
                        }),
                    });
                } catch (clientError) {
                    console.error('Error al actualizar cliente:', clientError);
                    // No interrumpir el flujo si falla la actualización del cliente
                }
                
                await Swal.fire({
                    title: '¡Éxito!',
                    text: 'Solicitud de contratación creada exitosamente',
                    icon: 'success',
                    confirmButtonText: 'OK'
                });
                // Resetear formulario manteniendo el usuario logueado
                setFormData({
                    rut_cliente: '',
                    cantidad_productos_vendidos: '',
                    velocidad_internet: '',
                    plan_tv: '',
                    plan_telefonia: '',
                    direccion_correo: '',
                    nombre_cliente: '',
                    email_cliente: '',
                    email: '',
                    celular_contacto: '',
                    telefono_secundario: '',
                    comuna: '',
                    direccion_completa: '',
                    numero_casa: '',
                    depto_oficina_letra: '',
                    region_venta: '',
                    canales_premium: '',
                    portabilidad_numero_fijo: '',
                    proveedor: 'CLARO',
                    id_plan: '',
                    plan_contratar: '',
                    streaming_tv: '',
                    creado_por: user?.userId || null
                });
                setClienteEncontrado(false);
                setPlanSeleccionado(null);
            } else {
                const error = await response.json();
                alert(`Error: ${error.message}`);
            }
        } catch (error) {
            console.error('Error al crear solicitud:', error);
            alert('Error al crear la solicitud');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="bg-white shadow-2xl rounded-xl overflow-hidden">
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-6">
                        <h1 className="text-3xl font-bold text-white">Nueva Solicitud de Contratación</h1>
                        <p className="text-blue-100 mt-2 text-lg">Complete todos los campos obligatorios para crear una nueva solicitud</p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-8 space-y-8">
                        {/* Información del Cliente */}
                        <div className="bg-white border border-gray-200 p-4 rounded-lg shadow-sm">
                            <div className="flex items-center mb-4">
                                <div className="bg-blue-500 p-2 rounded-lg mr-3">
                                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                    </svg>
                                </div>
                                <h2 className="text-xl font-bold text-black">Información del Cliente</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        RUT del Cliente *
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            name="rut_cliente"
                                            value={formData.rut_cliente}
                                            onChange={handleChange}
                                            className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                            placeholder="12.345.678-9"
                                            required
                                        />
                                        {clienteEncontrado && (
                                            <div className="absolute right-2 top-2">
                                                <div className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-medium flex items-center">
                                                    <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                    </svg>
                                                    Cliente encontrado
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Nombre del Cliente *
                                    </label>
                                    <input
                                        type="text"
                                        name="nombre_cliente"
                                        value={formData.nombre_cliente}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Email *
                                    </label>
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Celular de contacto *
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-black font-medium">
                                            +56
                                        </span>
                                        <input
                                            type="tel"
                                            name="celular_contacto"
                                            value={formData.celular_contacto}
                                            onChange={handleChange}
                                            className="w-full pl-12 pr-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                            placeholder="9 1234 5678"
                                            required
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Teléfono Secundario
                                    </label>
                                    <input
                                        type="tel"
                                        name="telefono_secundario"
                                        value={formData.telefono_secundario}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        placeholder="Opcional"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Ubicación */}
                        <div className="bg-white border border-gray-200 p-4 rounded-lg shadow-sm">
                            <div className="flex items-center mb-4">
                                <div className="bg-blue-500 p-2 rounded-lg mr-3">
                                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                </div>
                                <h2 className="text-xl font-bold text-black">Ubicación</h2>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Región Venta *
                                    </label>
                                    <select
                                        name="region_venta"
                                        value={formData.region_venta}
                                        onChange={handleRegionChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        required
                                    >
                                        <option value="">Seleccione una región</option>
                                        {uniqueRegions.map((region, index) => (
                                            <option key={`region-${index}-${region}`} value={region}>
                                                {region}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Comuna *
                                    </label>
                                    <select
                                        name="comuna"
                                        value={formData.comuna}
                                        onChange={handleComunaChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        required
                                    >
                                        <option value="">Seleccione una comuna</option>
                                        {/* Si hay una comuna del cliente que no está en la lista, mostrarla primero */}
                                        {clienteEncontrado && formData.comuna && !availableComunas.includes(formData.comuna) && (
                                            <option key={`comuna-cliente-${formData.comuna}`} value={formData.comuna}>
                                                {formData.comuna} (Cliente)
                                            </option>
                                        )}
                                        {availableComunas.map((comuna, index) => (
                                            <option key={`comuna-${index}-${comuna}`} value={comuna}>
                                                {comuna}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Dirección Completa *
                                    </label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            name="direccion_completa"
                                            value={formData.direccion_completa}
                                            onChange={handleChange}
                                            className="flex-1 px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                            placeholder="Ingrese la dirección completa"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={handleOpenMap}
                                            className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-colors duration-200 flex items-center gap-2"
                                            title="Abrir mapa para seleccionar ubicación"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                            Mapa
                                        </button>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1">
                                        Puede escribir la dirección manualmente o usar el botón "Mapa" para seleccionar la ubicación
                                    </p>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Número de Casa/Edificio *
                                    </label>
                                    <input
                                        type="text"
                                        name="numero_casa"
                                        value={formData.numero_casa || ''}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        placeholder="Ej: 1234, 567-A"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        DEPTO/OFICINA/LETRA O CASA INTERNA
                                    </label>
                                    <input
                                        type="text"
                                        name="depto_oficina_letra"
                                        value={formData.depto_oficina_letra}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        placeholder="Ej: Depto 101, Oficina A, Casa B"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Servicios y Planes */}
                        <div className="bg-white border border-gray-200 p-4 rounded-lg shadow-sm">
                            <div className="flex items-center mb-4">
                                <div className="bg-blue-500 p-2 rounded-lg mr-3">
                                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                    </svg>
                                </div>
                                <h2 className="text-xl font-bold text-black">Servicios y Planes</h2>
                            </div>
                            

                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Proveedor *
                                    </label>
                                    <select
                                        name="proveedor"
                                        value={formData.proveedor}
                                        onChange={handleProveedorChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        required
                                    >
                                        <option value="CLARO">CLARO</option>
                                        <option value="VTR">VTR</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Plan Disponible *
                                    </label>
                                    <select
                                        name="id_plan"
                                        value={formData.id_plan}
                                        onChange={handlePlanChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        required
                                    >
                                        <option value="">Seleccione un plan</option>
                                        {planesDisponibles.map((plan, index) => (
                                            <option key={`plan-${plan.id || index}-${plan.nombre_plan}`} value={plan.id || index}>
                                                {plan.nombre_plan} - ${Math.round(plan.costo || plan.precio_plan || 0).toLocaleString()}
                                            </option>
                                        ))}
                                    </select>
                                    {planesDisponibles.length === 0 && (
                                        <p className="text-sm text-gray-500 mt-1">
                                            No hay planes disponibles para {formData.proveedor}
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Cantidad de Productos
                                    </label>
                                    <input
                                        type="text"
                                        value={planSeleccionado?.cantidad_productos || ''}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md bg-gray-100 cursor-not-allowed"
                                        disabled
                                        placeholder="Se asigna automáticamente"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Portabilidad de número fijo
                                    </label>
                                    <select
                                        name="portabilidad_numero_fijo"
                                        value={formData.portabilidad_numero_fijo}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                        disabled={!formData.plan_telefonia || formData.plan_telefonia === 'Sin Telefonía'}
                                    >
                                        <option value="">Seleccione una opción</option>
                                        <option value="SI">Sí</option>
                                        <option value="NO">No</option>
                                    </select>
                                    {(!formData.plan_telefonia || formData.plan_telefonia === 'Sin Telefonía') && (
                                        <p className="text-xs text-gray-500 mt-1">Solo disponible en planes con telefonía</p>
                                    )}
                                </div>
                            </div>
                            
                            {/* Información del Plan */}
                            {planSeleccionado && (
                                <div className="mt-6 p-4 bg-white border border-gray-200 rounded-lg">
                                    <h4 className="text-lg font-semibold text-black mb-4">{planSeleccionado.nombre_plan}</h4>
                                    
                                    {/* Información General en 3 columnas */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        {/* Columna 1: Internet */}
                                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                                            <h6 className="text-lg font-bold text-blue-700 mb-3 flex items-center gap-2">
                                                📡 Internet
                                            </h6>
                                            <div className="space-y-2">
                                                {(planSeleccionado.velocidad_bajada || planSeleccionado.velocidad_subida || planSeleccionado.internet) ? (
                                                    <>
                                                        {planSeleccionado.velocidad_bajada && (
                                                            <div className="flex justify-between">
                                                                <span className="text-blue-600 font-medium">⬇️ Bajada:</span>
                                                                <span className="text-black font-semibold">{planSeleccionado.velocidad_bajada}</span>
                                                            </div>
                                                        )}
                                                        {planSeleccionado.velocidad_subida && (
                                                            <div className="flex justify-between">
                                                                <span className="text-blue-600 font-medium">⬆️ Subida:</span>
                                                                <span className="text-black font-semibold">{planSeleccionado.velocidad_subida}</span>
                                                            </div>
                                                        )}
                                                        {planSeleccionado.internet && (
                                                            <div className="mt-2 p-2 bg-blue-100 rounded">
                                                                <span className="text-black text-sm">{planSeleccionado.internet}</span>
                                                            </div>
                                                        )}
                                                    </>
                                                ) : (
                                                    <div className="text-center py-4">
                                                        <span className="text-gray-500 text-sm">Sin servicios</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Columna 2: Televisión */}
                                        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                                            <h6 className="text-lg font-bold text-green-700 mb-3 flex items-center gap-2">
                                                📺 Televisión
                                            </h6>
                                            <div className="space-y-2">
                                                {(planSeleccionado.plan_tv || planSeleccionado.canales_tv || planSeleccionado.canales_hd || planSeleccionado.canales_sd || planSeleccionado.decodificador || canalesPremiumInfo.length > 0) ? (
                                                    <>
                                                        {planSeleccionado.plan_tv && (
                                                            <div className="p-2 bg-green-100 rounded">
                                                                <span className="text-black font-medium">{planSeleccionado.plan_tv}</span>
                                                            </div>
                                                        )}
                                                        {/* Mostrar canales_tv si existe */}
                                                        {planSeleccionado.canales_tv && (
                                                            <div className="flex justify-between">
                                                                <span className="text-green-600 font-medium">📺 Canales TV:</span>
                                                                <span className="text-black font-semibold">{planSeleccionado.canales_tv}</span>
                                                            </div>
                                                        )}
                                                        {(planSeleccionado.canales_hd || planSeleccionado.canales_sd) && (
                                                            <div className="space-y-1">
                                                                {planSeleccionado.canales_hd && (
                                                                    <div className="flex justify-between">
                                                                        <span className="text-green-600 font-medium">📡 HD:</span>
                                                                        <span className="text-black font-semibold">{planSeleccionado.canales_hd}</span>
                                                                    </div>
                                                                )}
                                                                {planSeleccionado.canales_sd && (
                                                                    <div className="flex justify-between">
                                                                        <span className="text-green-600 font-medium">📺 SD:</span>
                                                                        <span className="text-black font-semibold">{planSeleccionado.canales_sd}</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                        {planSeleccionado.decodificador && (
                                                            <div className="flex justify-between">
                                                                <span className="text-green-600 font-medium">📦 Decodificador:</span>
                                                                <span className="text-black font-semibold">Incluido</span>
                                                            </div>
                                                        )}
                                                        {/* Canales Premium con imágenes */}
                                                        {canalesPremiumInfo.length > 0 && (
                                                            <div className="mt-3">
                                                                <span className="text-green-600 font-medium text-sm">🎬 Canales Premium:</span>
                                                                <div className="flex flex-wrap gap-2 mt-2">
                                                                    {canalesPremiumInfo.map((canal, index) => (
                                                                        <div key={index} className="flex items-center bg-white p-1 rounded border border-green-300 shadow-sm">
                                                                            {canal.imagen_url ? (
                                                                                <img
                                                                                    src={canal.imagen_url}
                                                                                    alt={canal.nombre_canal}
                                                                                    className="w-6 h-6 object-contain rounded mr-1"
                                                                                    onError={(e) => {
                                                                                        e.target.src = '/uploads/canales/default-channel.png';
                                                                                    }}
                                                                                />
                                                                            ) : (
                                                                                <div className="w-6 h-6 bg-gray-200 rounded mr-1 flex items-center justify-center">
                                                                                    <span className="text-xs">📺</span>
                                                                                </div>
                                                                            )}
                                                                            <span className="text-xs text-black font-medium">{canal.nombre_canal}</span>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                        {loadingChannels && (
                                                            <div className="text-center py-2">
                                                                <span className="text-green-600 text-sm">Cargando canales...</span>
                                                            </div>
                                                        )}
                                                    </>
                                                ) : (
                                                    <div className="text-center py-4">
                                                        <span className="text-gray-500 text-sm">Sin servicios</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Columna 3: Telefonía */}
                                        <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                                            <h6 className="text-lg font-bold text-purple-700 mb-3 flex items-center gap-2">
                                                📞 Telefonía
                                            </h6>
                                            <div className="space-y-2">
                                                {planSeleccionado.plan_telefonico && planSeleccionado.plan_telefonico !== '' && planSeleccionado.plan_telefonico !== null ? (
                                                    <>
                                                        <div className="p-2 bg-purple-100 rounded">
                                                            <span className="text-black font-medium">{planSeleccionado.plan_telefonico}</span>
                                                        </div>
                                                        {planSeleccionado.minutos_libres && (
                                                            <div className="flex justify-between">
                                                                <span className="text-purple-600 font-medium">⏱️ Minutos:</span>
                                                                <span className="text-black font-semibold">{planSeleccionado.minutos_libres}</span>
                                                            </div>
                                                        )}
                                                    </>
                                                ) : (
                                                    <div className="text-center py-4">
                                                        <span className="text-gray-500 text-sm">Sin servicio de telefonía</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {/* Información adicional del plan */}
                                    <div className="mt-4 pt-4 border-t border-gray-200">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                            <div className="bg-gray-50 p-2 rounded border text-center">
                                                <span className="block text-xs text-gray-600">Precio</span>
                                                <span className="text-black font-bold text-lg">${Math.round(planSeleccionado.costo || planSeleccionado.precio_plan || 0).toLocaleString()}</span>
                                            </div>
                                            <div className={`p-2 rounded border text-center ${
                                                planSeleccionado.proveedor?.toLowerCase() === 'claro' ? 'bg-red-100 border-red-300' :
                                                planSeleccionado.proveedor?.toLowerCase() === 'vtr' ? 'bg-purple-100 border-purple-300' :
                                                'bg-gray-50'
                                            }`}>
                                                <span className="block text-xs text-gray-600">Proveedor</span>
                                                <span className={`font-medium ${
                                                    planSeleccionado.proveedor?.toLowerCase() === 'claro' ? 'text-red-800' :
                                                    planSeleccionado.proveedor?.toLowerCase() === 'vtr' ? 'text-purple-800' :
                                                    'text-black'
                                                }`}>{planSeleccionado.proveedor}</span>
                                            </div>
                                            <div className="bg-gray-50 p-2 rounded border text-center">
                                                <span className="block text-xs text-gray-600">Tipo</span>
                                                <span className="text-black font-medium">{planSeleccionado.tipo_plan}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Botones */}
                        <div className="bg-white p-4 rounded-lg border border-gray-200">
                            <div className="flex justify-end space-x-3">
                                <button
                                    type="button"
                                    onClick={() => {
                                        // Reset completo con TODOS los campos
                                        setFormData({
                                            ...initialFormData,
                                            creado_por: user?.userId || null
                                        });
                                        setClienteEncontrado(false);
                                        setPlanSeleccionado(null);
                                    }}
                                    className="px-6 py-2 border border-gray-300 rounded-md text-black font-medium hover:bg-gray-100 hover:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500"
                                >
                                    <svg className="w-4 h-4 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="px-6 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? (
                                        <>
                                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            Creando...
                                        </>
                                    ) : (
                                        <>
                                            <svg className="w-4 h-4 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                            </svg>
                                            Crear Solicitud
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
            
            {/* Modal del Mapa */}
            <MapSelector
                isOpen={isMapOpen}
                onClose={handleCloseMap}
                onLocationSelect={handleLocationSelect}
                initialAddress={formData.direccion_completa}
                region={formData.region_venta}
                comuna={formData.comuna}
            />
        </div>
    );
}