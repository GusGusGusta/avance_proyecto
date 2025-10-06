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
    const [usarCostoPromo, setUsarCostoPromo] = useState(true); // Por defecto usar costo promocional
    const [zonaInfo, setZonaInfo] = useState(null); // Para almacenar información de zona y tipo_validación
    const [isDocumentModalOpen, setIsDocumentModalOpen] = useState(false);
    const [uploadedDocuments, setUploadedDocuments] = useState([]);
    const [currentDocument, setCurrentDocument] = useState({ file: null, type: '', observation: '' });
    const [userInfo, setUserInfo] = useState(null); // Para almacenar información completa del usuario
    const [coordinates, setCoordinates] = useState({
        latitude: null,
        longitude: null,
        validated: false
    });
    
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
        nacimiento: '',
        sexo: '',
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
        decodificadores_extra: 0,
        extensor_wifi: 0,
        creado_por: user?.userId || null // Usar ID del usuario logueado
    };
    
    const [formData, setFormData] = useState(initialFormData);

    // Actualizar creado_por cuando el usuario esté disponible y obtener información completa
    useEffect(() => {
        if (user?.userId) {
            setFormData(prev => ({
                ...prev,
                creado_por: user.userId
            }));
            // Obtener información completa del usuario
            fetchUserInfo(user.userId);
        }
    }, [user]);

    // Función para obtener información completa del usuario
    const fetchUserInfo = async (userId) => {
        try {
            const response = await axios.get(`/api/admin/user-info/${userId}`);
            setUserInfo(response.data);
        } catch (error) {
            console.error('Error al obtener información del usuario:', error);
        }
    };
    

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
                // Formatear fecha de nacimiento para input date
                let fechaNacimiento = '';
                if (cliente.fecha_nacimiento || cliente.nacimiento) {
                    const fecha = cliente.fecha_nacimiento || cliente.nacimiento;
                    // Si la fecha viene en formato ISO (YYYY-MM-DDTHH:mm:ss), extraer solo la fecha
                    if (fecha.includes('T')) {
                        fechaNacimiento = fecha.split('T')[0];
                    } else if (fecha.includes(' ')) {
                        // Si viene en formato YYYY-MM-DD HH:mm:ss, extraer solo la fecha
                        fechaNacimiento = fecha.split(' ')[0];
                    } else {
                        // Si ya está en formato YYYY-MM-DD, usarla directamente
                        fechaNacimiento = fecha;
                    }
                }
                
                setFormData(prev => ({
                    ...prev,
                    nombre_cliente: cliente.nombre || '',
                    direccion_correo: cliente.email_contacto || '',
                    email_cliente: cliente.email_contacto || '',
                    email: cliente.email_contacto || '',
                    celular_contacto: cliente.telefono_contacto || '',
                    nacimiento: fechaNacimiento,
                    sexo: cliente.sexo || '',
                    direccion_completa: cliente.direccion || '',
                    numero_casa: cliente.numero_casa || '',
                    depto_oficina_letra: cliente.depto_oficina_letra || '',
                    region_venta: regionValida,
                    comuna: comunaValida
                }));
                console.log('FormData actualizado');
                setClienteEncontrado(true);
                
                // Buscar información de zona automáticamente si tenemos región y comuna
                if (regionValida && comunaValida) {
                    try {
                        const zonaResponse = await fetch(`/api/administracion/comunas/zona-info?region=${encodeURIComponent(regionValida)}&comuna=${encodeURIComponent(comunaValida)}`);
                        if (zonaResponse.ok) {
                            const zonaData = await zonaResponse.json();
                            setZonaInfo(zonaData);
                            
                            // Mostrar alerta si es fuerza de zona
                            if (zonaData.zona && zonaData.zona.toLowerCase().includes('fuerza')) {
                                Swal.fire({
                                    title: '⚠️ Comuna Fuerza de Zona',
                                    text: `La comuna ${comunaValida} está marcada como fuerza de zona.`,
                                    icon: 'warning',
                                    confirmButtonText: 'Entendido'
                                });
                            }
                        }
                    } catch (error) {
                        console.error('Error al obtener información de zona:', error);
                    }
                }
                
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
            // Establecer el plan seleccionado con los campos de precio correctos
            const planConPrecios = {
                ...plan,
                // Asegurar que los campos de precio estén disponibles para la UI
                costo: plan.precio_normal,
                costo_promo: plan.precio_promo,
                promo_activo: plan.promo_activo
            };
            setPlanSeleccionado(planConPrecios);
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

    const handleComunaChange = async (e) => {
        const { value } = e.target;
        setFormData(prev => ({
            ...prev,
            comuna: value
        }));
        
        // Obtener información de zona y tipo_validación
        if (value && formData.region_venta) {
            try {
                const response = await fetch(`/api/administracion/comunas/zona-info?region=${encodeURIComponent(formData.region_venta)}&comuna=${encodeURIComponent(value)}`);
                if (response.ok) {
                    const zonaInfo = await response.json();
                    setZonaInfo(zonaInfo);
                } else {
                    setZonaInfo(null);
                }
            } catch (error) {
                console.error('Error al obtener información de zona:', error);
                setZonaInfo(null);
            }
        } else {
            setZonaInfo(null);
        }
        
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
            
            // Capturar coordenadas
            setCoordinates({
                latitude: locationData.lat,
                longitude: locationData.lng,
                validated: true
            });
            
            setFormData(prev => ({
                ...prev,
                direccion_completa: direccionBase,
                numero_casa: numeroCasaFinal
            }));
            
            let mensaje = `Dirección validada con mapa.\nCoordenadas: ${locationData.lat.toFixed(6)}, ${locationData.lng.toFixed(6)}`;
            if (formData.numero_casa) {
                mensaje = `Dirección validada con mapa. Se mantuvo el número de casa: ${formData.numero_casa}\nCoordenadas: ${locationData.lat.toFixed(6)}, ${locationData.lng.toFixed(6)}`;
            } else if (numeroCasaDetectado) {
                mensaje = `Dirección validada con mapa. Número de casa detectado: ${numeroCasaDetectado}\nCoordenadas: ${locationData.lat.toFixed(6)}, ${locationData.lng.toFixed(6)}`;
            }
            
            Swal.fire({
                title: 'Ubicación validada con mapa',
                text: mensaje,
                icon: 'success',
                timer: 4000,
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

    // Función para reiniciar el formulario
    const handleResetForm = () => {
        Swal.fire({
            title: '¿Reiniciar formulario?',
            text: 'Se perderán todos los datos ingresados',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, reiniciar',
            cancelButtonText: 'Cancelar'
        }).then((result) => {
            if (result.isConfirmed) {
                // Reiniciar todos los estados
                setFormData({
                    ...initialFormData,
                    creado_por: user?.userId || null
                });
                setPlanSeleccionado(null);
                setClienteEncontrado(false);
                setZonaInfo(null);
                setUploadedDocuments([]);
                setCurrentDocument({ file: null, type: '', observation: '' });
                setUsarCostoPromo(true);
                setCoordinates({
                    latitude: null,
                    longitude: null,
                    validated: false
                });
                
                Swal.fire({
                    title: 'Formulario reiniciado',
                    text: 'Todos los campos han sido limpiados',
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end'
                });
            }
        });
    };

    // Funciones para manejar documentos
    const handleOpenDocumentModal = () => {
        setIsDocumentModalOpen(true);
        setCurrentDocument({ file: null, type: '', observation: '' });
    };

    const handleCloseDocumentModal = () => {
        setIsDocumentModalOpen(false);
        setCurrentDocument({ file: null, type: '', observation: '' });
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (file) {
            // Validar tamaño (10MB)
            if (file.size > 10 * 1024 * 1024) {
                Swal.fire({
                    title: 'Archivo muy grande',
                    text: 'El archivo no puede superar los 10MB',
                    icon: 'error',
                    confirmButtonText: 'OK'
                });
                return;
            }
            
            // Validar tipo de archivo
            const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
            if (!allowedTypes.includes(file.type)) {
                Swal.fire({
                    title: 'Tipo de archivo no válido',
                    text: 'Solo se permiten imágenes (JPG, PNG) y archivos PDF',
                    icon: 'error',
                    confirmButtonText: 'OK'
                });
                return;
            }
            
            setCurrentDocument(prev => ({ ...prev, file }));
        }
    };

    const handleDocumentTypeChange = (e) => {
        setCurrentDocument(prev => ({ ...prev, type: e.target.value }));
    };

    const handleObservationChange = (e) => {
        setCurrentDocument(prev => ({ ...prev, observation: e.target.value }));
    };

    const handleUploadDocument = async () => {
        if (!currentDocument.file || !currentDocument.type) {
            Swal.fire({
                title: 'Campos requeridos',
                text: 'Debe seleccionar un archivo y un tipo de documento',
                icon: 'warning',
                confirmButtonText: 'OK'
            });
            return;
        }

        // Verificar si ya existe un documento del mismo tipo
        const existingDocument = uploadedDocuments.find(doc => doc.type === currentDocument.type);
        if (existingDocument) {
            const result = await Swal.fire({
                title: 'Documento existente',
                text: `Ya existe un documento de tipo "${getDocumentTypeName(currentDocument.type)}". ¿Desea reemplazarlo?`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#3085d6',
                cancelButtonColor: '#d33',
                confirmButtonText: 'Sí, reemplazar',
                cancelButtonText: 'Cancelar'
            });
            
            if (!result.isConfirmed) {
                return;
            }
            
            // Eliminar el documento existente
            await handleRemoveDocument(existingDocument.id);
        }

        try {
            // Mostrar loading
            Swal.fire({
                title: 'Subiendo archivo...',
                text: 'Por favor espere',
                allowOutsideClick: false,
                didOpen: () => {
                    Swal.showLoading();
                }
            });

            // Crear FormData para enviar el archivo
            const uploadFormData = new FormData();
            uploadFormData.append('document', currentDocument.file);
            uploadFormData.append('type', currentDocument.type);
            uploadFormData.append('observation', currentDocument.observation);

            const response = await fetch('/api/upload-documents', {
                method: 'POST',
                body: uploadFormData
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || 'Error al subir el archivo');
            }

            // Agregar documento a la lista
            const newDocument = {
                id: Date.now(),
                file: currentDocument.file,
                type: currentDocument.type,
                observation: currentDocument.observation,
                fileName: currentDocument.file.name,
                fileSize: currentDocument.file.size,
                url: result.url,
                filename: result.filename,
                uploadDate: new Date().toISOString()
            };

            setUploadedDocuments(prev => [...prev, newDocument]);
            
            // Limpiar solo el formulario actual para permitir subir más documentos
            setCurrentDocument({ file: null, type: '', observation: '' });
            
            Swal.fire({
                title: 'Documento subido',
                text: 'El documento se ha subido correctamente',
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end'
            });

        } catch (error) {
            console.error('Error al subir documento:', error);
            Swal.fire({
                title: 'Error al subir archivo',
                text: error.message || 'Ocurrió un error inesperado',
                icon: 'error',
                confirmButtonText: 'OK'
            });
        }
    };

    // Función auxiliar para obtener el nombre del tipo de documento
    const getDocumentTypeName = (type) => {
        const types = {
            'cedula_1': 'Cédula 1',
            'cedula_2': 'Cédula 2',
            'boletas': 'Boletas',
            'arriendo': 'Arriendo',
            'otro': 'Otro'
        };
        return types[type] || type;
    };

    const handleRemoveDocument = async (documentId) => {
        const document = uploadedDocuments.find(doc => doc.id === documentId);
        
        Swal.fire({
            title: '¿Eliminar documento?',
            text: 'Esta acción no se puede deshacer',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    // Si el documento tiene una URL de archivo, intentar eliminarlo del servidor
                    if (document?.url) {
                        await fetch(`/api/upload-documents?filePath=${encodeURIComponent(document.url)}`, {
                            method: 'DELETE'
                        });
                    }
                } catch (error) {
                    console.error('Error al eliminar archivo del servidor:', error);
                    // Continuar con la eliminación de la lista aunque falle la eliminación del servidor
                }
                
                setUploadedDocuments(prev => prev.filter(doc => doc.id !== documentId));
                Swal.fire({
                    title: 'Eliminado',
                    text: 'El documento ha sido eliminado',
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end'
                });
            }
        });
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

            // Mapear documentos a campos específicos
            const documentUrls = {
                foto_carnet_frente: null,
                foto_carnet_reverso: null,
                boleta_luz: null
            };
            
            uploadedDocuments.forEach(doc => {
                if (doc.type === 'cedula_1') {
                    documentUrls.foto_carnet_frente = doc.url;
                } else if (doc.type === 'cedula_2') {
                    documentUrls.foto_carnet_reverso = doc.url;
                } else if (doc.type === 'boletas') {
                    documentUrls.boleta_luz = doc.url;
                }
            });
            
            // Calcular valor_oferta
            let valorOferta = null;
            if (planSeleccionado) {
                if (planSeleccionado.promo_activo && planSeleccionado.precio_promo && usarCostoPromo) {
                    valorOferta = Math.round(planSeleccionado.precio_promo);
                } else {
                    valorOferta = Math.round(planSeleccionado.precio_normal || planSeleccionado.precio_plan || 0);
                }
            }
            
            // Obtener mes actual
            const mesVenta = new Date().getMonth() + 1; // getMonth() retorna 0-11, necesitamos 1-12
            
            const response = await fetch('/api/contrataciones/solicitud', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ...formData,
                    marca_temporal: new Date().toISOString(),
                    estado: 'PENDIENTE BACK',
                    creado_por: user.userId,
                    // Nuevos campos requeridos
                    tipo_validacion: zonaInfo?.tipo_validacion || null,
                    hfc_fibra_optica: planSeleccionado?.ed || null,
                    decodificadores_adicionales: parseInt(formData.decodificadores_extra) || 0,
                    extensor_wifi: parseInt(formData.extensor_wifi) || 0,
                    canales_premium: planSeleccionado?.canales_premium || null,
                    valor_oferta: valorOferta,
                    foto_carnet_frente: documentUrls.foto_carnet_frente,
                    foto_carnet_reverso: documentUrls.foto_carnet_reverso,
                    boleta_luz: documentUrls.boleta_luz,
                    vendedor: userInfo ? `${userInfo.nombres || ''} ${userInfo.apellidos || ''}`.trim() : (user?.nombre || user?.email || 'Usuario'),
                    supervisor: userInfo?.supervisor?.id || null,
                    zona_venta: userInfo?.zona_venta?.id || null,
                    jefe_zonal: userInfo?.jefe_zona?.id || null,
                    mes_venta: mesVenta,
                    zona: zonaInfo?.zona || null,
                    id_plan: planSeleccionado?.id || null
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
                            nacimiento: formData.nacimiento || null,
                            sexo: formData.sexo || null
                        }),
                    });
                } catch (clientError) {
                    console.error('Error al actualizar cliente:', clientError);
                    // No interrumpir el flujo si falla la actualización del cliente
                }
                
                // DEBUG: Verificar estado de coordenadas
                console.log('🐛 DEBUG - Estado de coordenadas:', {
                    validated: coordinates.validated,
                    latitude: coordinates.latitude,
                    longitude: coordinates.longitude,
                    validatedType: typeof coordinates.validated,
                    latitudeType: typeof coordinates.latitude,
                    longitudeType: typeof coordinates.longitude
                });
                
                const shouldCreatePoint = coordinates.validated && coordinates.latitude && coordinates.longitude;
                console.log('🐛 DEBUG - ¿Debería crear punto?:', shouldCreatePoint);
                
                // Crear punto de interés automáticamente si hay coordenadas validadas
                if (coordinates.validated && coordinates.latitude && coordinates.longitude) {
                    try {
                        // Construir descripción detallada del plan
                        let planDetalle = '';
                        if (planSeleccionado) {
                            planDetalle = `Plan: ${planSeleccionado.nombre_plan || 'N/A'}\n`;
                            if (planSeleccionado.velocidad_internet) {
                                planDetalle += `Internet: ${planSeleccionado.velocidad_internet}\n`;
                            }
                            if (planSeleccionado.plan_tv) {
                                planDetalle += `TV: ${planSeleccionado.plan_tv}\n`;
                            }
                            if (planSeleccionado.plan_telefonia) {
                                planDetalle += `Telefonía: ${planSeleccionado.plan_telefonia}\n`;
                            }
                            if (planSeleccionado.canales_premium) {
                                planDetalle += `Canales Premium: ${planSeleccionado.canales_premium}\n`;
                            }
                            if (planSeleccionado.streaming_tv) {
                                planDetalle += `Streaming TV: ${planSeleccionado.streaming_tv}\n`;
                            }
                            // Agregar información de precios
                            const precioFinal = (planSeleccionado.promo_activo && planSeleccionado.costo_promo && usarCostoPromo) 
                                ? planSeleccionado.costo_promo 
                                : (planSeleccionado.costo || planSeleccionado.precio_plan || 0);
                            planDetalle += `Precio: $${Math.round(precioFinal).toLocaleString()}`;
                            if (planSeleccionado.promo_activo && planSeleccionado.costo_promo && usarCostoPromo) {
                                planDetalle += ` (Precio promocional - Normal: $${Math.round(planSeleccionado.costo || planSeleccionado.precio_plan || 0).toLocaleString()})`;
                            }
                            planDetalle += `\nProveedor: ${planSeleccionado.proveedor || 'N/A'}`;
                        }

                        // Construir descripción completa
                        const descripcionCompleta = `SOLICITUD DE CONTRATACIÓN\n` +
                            `Cliente: ${formData.nombre_cliente}\n` +
                            `RUT: ${formData.rut_cliente}\n` +
                            `Teléfono: ${formData.celular_contacto}\n` +
                            `Email: ${formData.email || 'N/A'}\n` +
                            `Dirección: ${formData.direccion_completa}\n` +
                            `Región: ${formData.region_venta}\n` +
                            `Comuna: ${formData.comuna}\n` +
                            `Estado: PENDIENTE BACK\n` +
                            `Servicio: Hogar\n` +
                            `Cantidad Productos: ${formData.cantidad_productos_vendidos}\n` +
                            `\n--- DETALLES DEL PLAN ---\n` +
                            planDetalle +
                            `\n\n--- INFORMACIÓN EJECUTIVO ---\n` +
                            `Ejecutivo: ${user?.nombre || user?.email || 'N/A'}\n` +
                            `ID Usuario: ${user?.userId}\n` +
                            `Fecha Creación: ${new Date().toLocaleString('es-CL')}`;

                        await fetch('/api/mapa/mapa_puntos', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({
                                region: formData.region_venta,
                                comuna: formData.comuna,
                                latitud: coordinates.latitude,
                                longitud: coordinates.longitude,
                                titulo: `${result.id_solicitud || 'Nueva'}`,
                                descripcion: descripcionCompleta,
                                rut_cliente: formData.rut_cliente,
                                cliente: formData.nombre_cliente,
                                servicio: 'Hogar',
                                zona: zonaInfo?.zona || null,
                                tipo_validacion: zonaInfo?.tipo_validacion || null,
                                estado_solicitud: 'SOLICITADA',
                                tipo_punto: 'cliente',
                                color: '#FF0000',
                                icono: 'marker',
                                visible: 1,
                                id_solicitud: result.id_solicitud
                            }),
                        });
                        console.log('Punto de interés creado exitosamente');
                    } catch (pointError) {
                        console.error('Error al crear punto de interés:', pointError);
                        // No interrumpir el flujo si falla la creación del punto
                    }
                }
                
                await Swal.fire({
                    title: '¡Éxito!',
                    text: coordinates.validated ? 
                        'Solicitud de contratación creada exitosamente y punto de interés generado en el mapa' : 
                        'Solicitud de contratación creada exitosamente',
                    icon: 'success',
                    confirmButtonText: 'OK'
                });
                // Resetear formulario manteniendo el usuario logueado
                setFormData({
                    ...initialFormData,
                    creado_por: user?.userId || null
                });
                setClienteEncontrado(false);
                setPlanSeleccionado(null);
                setCoordinates({
                    latitude: null,
                    longitude: null,
                    validated: false
                });
                setZonaInfo(null);
                setUploadedDocuments([]);
                setCurrentDocument({ file: null, type: '', observation: '' });
                setUsarCostoPromo(true);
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
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <button
                                    type="button"
                                    onClick={handleResetForm}
                                    className="bg-white/20 hover:bg-white/30 text-white p-2 rounded-lg transition-all duration-200 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-white/50"
                                    title="Reiniciar formulario"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                </button>
                                <div>
                                    <h1 className="text-3xl font-bold text-white">Nueva Solicitud de Contratación</h1>
                                    <p className="text-blue-100 mt-2 text-lg">Complete todos los campos obligatorios para crear una nueva solicitud</p>
                                </div>
                            </div>
                        </div>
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
                                        Fecha de Nacimiento
                                    </label>
                                    <input
                                        type="date"
                                        name="nacimiento"
                                        value={formData.nacimiento}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Sexo
                                    </label>
                                    <select
                                        name="sexo"
                                        value={formData.sexo}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                    >
                                        <option value="">Seleccione</option>
                                        <option value="masculino">Masculino</option>
                                        <option value="femenino">Femenino</option>
                                        <option value="prefiero no decir">Prefiero no decir</option>
                                    </select>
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
                                
                                {/* Información de Zona y Tipo de Validación */}
                                {zonaInfo && (
                                    <div className="md:col-span-2">
                                        <div className="bg-gray-50 p-3 rounded-md border">
                                            <h4 className="text-sm font-medium text-gray-700 mb-2">Información de la Comuna</h4>
                                            <div className="flex flex-wrap gap-3">
                                                {/* Información de Zona */}
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-medium text-gray-600">Zona:</span>
                                                    <span 
                                                        className={`px-2 py-1 rounded text-xs font-medium ${
                                                            zonaInfo.zona && zonaInfo.zona.toLowerCase().includes('fuerza') 
                                                                ? 'bg-red-100 text-red-800' 
                                                                : 'bg-green-100 text-green-800'
                                                        }`}
                                                    >
                                                        {zonaInfo.zona || 'No especificada'}
                                                    </span>
                                                    {zonaInfo.zona && zonaInfo.zona.toLowerCase().includes('fuerza') && (
                                                        <span className="text-red-600 text-xs font-bold">⚠️ COMUNA FUERZA DE ZONA</span>
                                                    )}
                                                </div>
                                                
                                                {/* Información de Tipo de Validación */}
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-medium text-gray-600">Validación:</span>
                                                    <span 
                                                        className={`px-2 py-1 rounded text-xs font-medium ${
                                                            zonaInfo.tipo_validacion && zonaInfo.tipo_validacion.toLowerCase().includes('facial') 
                                                                ? 'bg-blue-100 text-blue-800' 
                                                                : 'bg-green-100 text-green-800'
                                                        }`}
                                                    >
                                                        {zonaInfo.tipo_validacion || 'No especificada'}
                                                    </span>
                                                </div>
                                                
                                                {/* Información de Coordenadas */}
                                                {coordinates.validated && (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-medium text-gray-600">Coordenadas:</span>
                                                        <span className="px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                                                            📍 {coordinates.latitude.toFixed(6)}, {coordinates.longitude.toFixed(6)}
                                                        </span>
                                                        <span className="text-green-600 text-xs font-bold">✅ VALIDADO CON MAPA</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                                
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
                                        {planesDisponibles.map((plan, index) => {
                                            // Determinar el precio a mostrar
                                            let precioMostrar = plan.precio_normal || 0;
                                            let textoPromo = '';
                                            
                                            if (plan.promo_activo && plan.precio_promo) {
                                                precioMostrar = plan.precio_promo;
                                                textoPromo = ' (PROMO)';
                                            }
                                            
                                            return (
                                                <option key={`plan-${plan.id || index}-${plan.nombre_plan}`} value={plan.id || index}>
                                                    {plan.nombre_plan} - ${Math.round(precioMostrar).toLocaleString()}{textoPromo}
                                                </option>
                                            );
                                        })}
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
                                
                                {/* Decodificadores Extra */}
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Decodificadores Extra (Máximo 4)
                                    </label>
                                    <select
                                        name="decodificadores_extra"
                                        value={formData.decodificadores_extra}
                                        onChange={handleChange}
                                        className={`w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 ${
                                            !planSeleccionado?.plan_tv || planSeleccionado?.plan_tv === 'Sin TV' 
                                                ? 'bg-gray-100 cursor-not-allowed' 
                                                : ''
                                        }`}
                                        disabled={!planSeleccionado?.plan_tv || planSeleccionado?.plan_tv === 'Sin TV'}
                                    >
                                        <option value={0}>0</option>
                                        <option value={1}>1</option>
                                        <option value={2}>2</option>
                                        <option value={3}>3</option>
                                        <option value={4}>4</option>
                                    </select>
                                    {(!planSeleccionado?.plan_tv || planSeleccionado?.plan_tv === 'Sin TV') && (
                                        <p className="text-xs text-gray-500 mt-1">Solo disponible en planes con TV</p>
                                    )}
                                </div>
                                
                                {/* Extensor WiFi */}
                                <div>
                                    <label className="block text-sm font-medium text-black mb-1">
                                        Extensor WiFi (Máximo 1)
                                    </label>
                                    <select
                                        name="extensor_wifi"
                                        value={formData.extensor_wifi}
                                        onChange={handleChange}
                                        className={`w-full px-3 py-2 text-black border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 ${
                                            !planSeleccionado?.internet || planSeleccionado?.internet === 'Sin Internet' 
                                                ? 'bg-gray-100 cursor-not-allowed' 
                                                : ''
                                        }`}
                                        disabled={!planSeleccionado?.internet || planSeleccionado?.internet === 'Sin Internet'}
                                    >
                                        <option value={0}>0</option>
                                        <option value={1}>1</option>
                                    </select>
                                    {(!planSeleccionado?.internet || planSeleccionado?.internet === 'Sin Internet') && (
                                        <p className="text-xs text-gray-500 mt-1">Solo disponible en planes con Internet</p>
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
                                                        {planSeleccionado.ed && (
                                                            <div className="flex justify-between">
                                                                <span className="text-blue-600 font-medium">🔧 ED:</span>
                                                                <span className="text-black font-semibold">{planSeleccionado.ed}</span>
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
                                                {planSeleccionado.promo_activo && planSeleccionado.costo_promo && usarCostoPromo ? (
                                                    <div className="flex flex-col items-center">
                                                        <span className="text-gray-500 line-through text-sm">${Math.round(planSeleccionado.costo || planSeleccionado.precio_plan || 0).toLocaleString()}</span>
                                                        <span className="text-orange-600 font-bold text-lg">${Math.round(planSeleccionado.costo_promo || 0).toLocaleString()}</span>
                                                        <span className="text-xs text-orange-600 font-medium">Precio Oferta</span>
                                                    </div>
                                                ) : (
                                                    <span className="text-black font-bold text-lg">${Math.round(planSeleccionado.costo || planSeleccionado.precio_plan || 0).toLocaleString()}</span>
                                                )}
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
                                    
                                    {/* Información de Promoción Activa */}
                                    {planSeleccionado.promo_activo && planSeleccionado.costo_promo && (
                                        <div className="mt-4 p-4 bg-gradient-to-r from-orange-50 to-red-50 border border-orange-200 rounded-lg">
                                            <div className="flex items-center justify-between mb-3">
                                                <div className="flex items-center">
                                                    <div className="bg-orange-500 p-2 rounded-full mr-3">
                                                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                                                        </svg>
                                                    </div>
                                                    <h5 className="text-lg font-bold text-orange-800">🎉 Plan con Promo Activa</h5>
                                                </div>
                                                
                                                {/* Toggle Switch */}
                                                <div className="flex items-center space-x-3">
                                                    <span className={`text-sm font-medium transition-colors ${
                                                        !usarCostoPromo ? 'text-gray-900' : 'text-gray-500'
                                                    }`}>Precio Normal</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setUsarCostoPromo(!usarCostoPromo)}
                                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 ${
                                                            usarCostoPromo ? 'bg-orange-500' : 'bg-gray-300'
                                                        }`}
                                                    >
                                                        <span
                                                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                                                usarCostoPromo ? 'translate-x-6' : 'translate-x-1'
                                                            }`}
                                                        />
                                                    </button>
                                                    <span className={`text-sm font-medium transition-colors ${
                                                        usarCostoPromo ? 'text-orange-900' : 'text-gray-500'
                                                    }`}>Precio Oferta</span>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div className="bg-white p-3 rounded border border-orange-300">
                                                    <span className="block text-sm font-medium text-orange-700 mb-1">Costo Promocional</span>
                                                    <span className="text-orange-900 font-bold text-xl">${Math.round(planSeleccionado.costo_promo || 0).toLocaleString()}</span>
                                                </div>
                                                {planSeleccionado.cuota && (
                                                    <div className="bg-white p-3 rounded border border-orange-300">
                                                        <span className="block text-sm font-medium text-orange-700 mb-1">Cuota</span>
                                                        <span className="text-orange-900 font-bold text-xl">{planSeleccionado.cuota} cuotas</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Sección de Documentos */}
                        <div className="bg-white border border-gray-200 p-4 rounded-lg shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center">
                                    <div className="bg-blue-500 p-2 rounded-lg mr-3">
                                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                        </svg>
                                    </div>
                                    <h2 className="text-xl font-bold text-black">Documentos Adjuntos</h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleOpenDocumentModal}
                                    className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-colors duration-200 flex items-center gap-2"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                    </svg>
                                    Agregar Documento
                                </button>
                            </div>
                            
                            {/* Lista de documentos subidos */}
                            {uploadedDocuments.length > 0 ? (
                                <div className="space-y-3">
                                    <h4 className="text-sm font-medium text-gray-700">Documentos subidos ({uploadedDocuments.length}):</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {uploadedDocuments.map((doc) => (
                                            <div key={doc.id} className="bg-gray-50 p-3 rounded-md border border-gray-200">
                                                <div className="flex items-start justify-between">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded font-medium">
                                                                {doc.type}
                                                            </span>
                                                            <span className="text-xs text-gray-500">
                                                                {(doc.fileSize / 1024 / 1024).toFixed(2)} MB
                                                            </span>
                                                        </div>
                                                        <p className="text-sm font-medium text-gray-900 truncate" title={doc.fileName}>
                                                            {doc.fileName}
                                                        </p>
                                                        {doc.observation && (
                                                            <p className="text-xs text-gray-600 mt-1">
                                                                <strong>Observación:</strong> {doc.observation}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveDocument(doc.id)}
                                                        className="ml-2 p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded"
                                                        title="Eliminar documento"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center py-8 text-gray-500">
                                    <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    <p>No hay documentos adjuntos</p>
                                    <p className="text-sm">Haga clic en "Agregar Documento" para subir archivos</p>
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
            
            {/* Modal de Documentos */}
            {isDocumentModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
                        <div className="flex h-full max-h-[90vh]">
                            {/* Lista de documentos subidos - Lado izquierdo */}
                            <div className="w-1/2 border-r border-gray-200 flex flex-col">
                                <div className="p-4 border-b border-gray-200">
                                    <h3 className="text-lg font-semibold text-gray-900">Documentos Subidos</h3>
                                    <p className="text-sm text-gray-600 mt-1">Solo se permite un archivo por tipo</p>
                                </div>
                                <div className="flex-1 overflow-y-auto p-4">
                                    {uploadedDocuments.length > 0 ? (
                                        <div className="space-y-3">
                                            {uploadedDocuments.map((doc) => (
                                                <div key={doc.id} className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                                                    <div className="flex items-start justify-between">
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                                                    {getDocumentTypeName(doc.type)}
                                                                </span>
                                                            </div>
                                                            <p className="text-sm font-medium text-gray-900 truncate" title={doc.fileName}>
                                                                {doc.fileName}
                                                            </p>
                                                            <p className="text-xs text-gray-500 mt-1">
                                                                {(doc.fileSize / 1024 / 1024).toFixed(2)} MB
                                                            </p>
                                                            {doc.observation && (
                                                                <p className="text-xs text-gray-600 mt-1">
                                                                    <strong>Obs:</strong> {doc.observation}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveDocument(doc.id)}
                                                            className="ml-2 p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded"
                                                            title="Eliminar documento"
                                                        >
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-center py-8 text-gray-500">
                                            <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                            <p>No hay documentos subidos</p>
                                            <p className="text-sm">Suba archivos usando el formulario de la derecha</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                            
                            {/* Formulario de subida - Lado derecho */}
                            <div className="w-1/2 flex flex-col">
                                <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                                    <h3 className="text-lg font-semibold text-gray-900">Subir Documento</h3>
                                    <button
                                        type="button"
                                        onClick={handleCloseDocumentModal}
                                        className="text-gray-400 hover:text-gray-600 focus:outline-none"
                                    >
                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>
                                
                                <div className="flex-1 overflow-y-auto p-4">
                                    <div className="space-y-4">
                                        {/* Selector de tipo de documento */}
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Tipo de Documento *
                                            </label>
                                            <select
                                                value={currentDocument.type}
                                                onChange={handleDocumentTypeChange}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                                required
                                            >
                                                <option value="">Seleccionar tipo...</option>
                                                <option value="cedula_1">Cédula 1</option>
                                                <option value="cedula_2">Cédula 2</option>
                                                <option value="boletas">Boletas</option>
                                                <option value="arriendo">Arriendo</option>
                                                <option value="otro">Otro</option>
                                            </select>
                                            {currentDocument.type && uploadedDocuments.find(doc => doc.type === currentDocument.type) && (
                                                <p className="text-xs text-amber-600 mt-1">
                                                    ⚠️ Ya existe un documento de este tipo. Se reemplazará al subir.
                                                </p>
                                            )}
                                        </div>
                                        
                                        {/* Selector de archivo */}
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Archivo *
                                            </label>
                                            <input
                                                type="file"
                                                onChange={handleFileSelect}
                                                accept=".pdf,.jpg,.jpeg,.png,.gif,.bmp,.webp"
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                                required
                                            />
                                            <p className="text-xs text-gray-500 mt-1">
                                                Formatos permitidos: PDF, JPG, PNG, GIF, BMP, WEBP. Máximo 10MB.
                                            </p>
                                        </div>
                                        
                                        {/* Campo de observación */}
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Observación
                                            </label>
                                            <textarea
                                                value={currentDocument.observation}
                                                onChange={handleObservationChange}
                                                placeholder="Agregar observación opcional..."
                                                rows={3}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                                            />
                                        </div>
                                        
                                        {/* Información del archivo seleccionado */}
                                        {currentDocument.file && (
                                            <div className="bg-gray-50 p-3 rounded-md border">
                                                <h4 className="text-sm font-medium text-gray-700 mb-2">Archivo seleccionado:</h4>
                                                <div className="text-sm text-gray-600">
                                                    <p><strong>Nombre:</strong> {currentDocument.file.name}</p>
                                                    <p><strong>Tamaño:</strong> {(currentDocument.file.size / 1024 / 1024).toFixed(2)} MB</p>
                                                    <p><strong>Tipo:</strong> {currentDocument.file.type}</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                
                                {/* Botones del modal */}
                                <div className="p-4 border-t border-gray-200">
                                    <div className="flex justify-between">
                                        <button
                                            type="button"
                                            onClick={handleUploadDocument}
                                            disabled={!currentDocument.type || !currentDocument.file}
                                            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                            </svg>
                                            Cargar Archivo
                                        </button>
                                        
                                        <div className="flex space-x-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCurrentDocument({ file: null, type: '', observation: '' });
                                                }}
                                                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 flex items-center gap-2"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                                Cancelar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleCloseDocumentModal}
                                                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 flex items-center gap-2"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                </svg>
                                                Guardar y Salir
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}