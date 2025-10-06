//edificios/edificios/page.js
'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Building2, User, Eye, Ban, CheckCircle, MapPin } from 'lucide-react'; // Removed Trash2, added Ban and CheckCircle
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { formatRut, validateRut } from '../../../../../lib/rutUtils';
import { useAuth } from '../../../context/AuthContext';
import dynamic from 'next/dynamic';

// Importar MapSelectorMapLibre dinámicamente para evitar problemas de SSR
const MapSelector = dynamic(() => import('../../../components/MapSelectorMapLibre'), {
    ssr: false,
    loading: () => <div className="flex justify-center items-center h-64">Cargando mapa...</div>
});

// TanStack Table imports
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    flexRender,
} from '@tanstack/react-table';

const initialFormData = {
    id: null,
    nombre: '',
    email: '',
    contacto: '',
    region: '',
    comuna: '',
    direccion: '',
    pisos: '',
    latitud: null,
    longitud: null,
    id_trabajador_1: null,
    id_trabajador_2: null,
    id_trabajador_3: null,
    estado: true,
    newTrabajador1: { rut: '', nombre: '', email: '', contacto: '', cargo: 'conserje', isVisible: false, isAssigned: false },
    newTrabajador2: { rut: '', nombre: '', email: '', contacto: '', cargo: 'conserje', isVisible: false, isAssigned: false },
    newTrabajador3: { rut: '', nombre: '', email: '', contacto: '', cargo: 'conserje', isVisible: false, isAssigned: false },
};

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
    const columnFilterValue = column.getFilterValue(); // Valor actual del filtro en la tabla (proviene de TanStack Table)
    const [inputValue, setInputValue] = useState(columnFilterValue ?? ''); // Estado local para el valor del input
    const debouncedInputValue = useDebounce(inputValue, 500); // Valor del input después del debounce
    const inputRef = useRef(null); // Referencia al elemento DOM del input
    const isInputFocusedRef = useRef(false); // Ref para saber si el input está actualmente enfocado

    // Efecto 1: Sincronizar el estado local (inputValue) con cambios externos en el filtro de la columna.
    // Esto es crucial si el filtro de la columna cambia por una acción que no es la propia escritura del usuario
    // (ej. el filtro global se limpia, o se establece un filtro inicial programáticamente).
    // Solo se actualiza si el input NO está enfocado y el valor de la columna difiere de nuestro input.
    useEffect(() => {
        // Obtenemos el valor más reciente del filtro de la columna directamente de la instancia.
        const currentColumnFilterValue = column.getFilterValue();
        if (!isInputFocusedRef.current && (currentColumnFilterValue ?? '') !== inputValue) {
            setInputValue(currentColumnFilterValue ?? '');
        }
    }, [columnFilterValue, inputValue, column]); // `inputValue` en dependencias para reaccionar si cambia externamente y necesitamos resincronizar,
                                              // `column` para asegurar que `column.getFilterValue()` es el más reciente.

    // Efecto 2: Aplicar el valor debounced al filtro de la columna de TanStack Table.
    // Esta acción puede causar un re-renderizado de la tabla.
    useEffect(() => {
        // Solo actualiza el filtro de la columna si el valor debounced es diferente del valor actual del filtro.
        // Esto previene actualizaciones innecesarias del filtro de la tabla.
        if ((column.getFilterValue() ?? '') !== debouncedInputValue) {
            column.setFilterValue(debouncedInputValue);

            // IMPORTANTE: Si el input estaba enfocado ANTES de que se aplicara el filtro,
            // intentamos re-enfocarlo DESPUÉS de que React haya tenido la oportunidad de re-renderizar.
            // requestAnimationFrame asegura que esto ocurra justo antes del próximo pintado del navegador.
            if (isInputFocusedRef.current && inputRef.current) {
                requestAnimationFrame(() => {
                    if (inputRef.current) { // Comprobación adicional por si el componente se desmonta inesperadamente
                        inputRef.current.focus();
                        // Coloca el cursor al final del texto para una mejor experiencia de usuario.
                        const val = inputRef.current.value;
                        inputRef.current.setSelectionRange(val.length, val.length);
                    }
                });
            }
        }
    }, [debouncedInputValue, column]); // Dependencias: el valor debounced y la instancia de la columna (estable)

    const columnHeader = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

    return (
        <div className="relative w-full">
            <input
                ref={inputRef} // Asigna la referencia al input
                type="text"
                value={inputValue} // El valor del input es controlado por el estado local
                onChange={e => setInputValue(e.target.value)} // Actualiza el estado local al escribir
                // Estos manejadores de eventos actualizan la referencia de foco.
                onFocus={() => { isInputFocusedRef.current = true; }}
                onBlur={() => { isInputFocusedRef.current = false; }}
                placeholder={`Buscar ${columnHeader}...`}
                className="w-full pr-7 px-2 py-1 text-sm border border-gray-300 rounded-md shadow-sm text-gray-900"
                onClick={e => e.stopPropagation()} // Evita que un click en el input active la ordenación de la columna
            />
            {inputValue && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setInputValue(''); // Limpia el estado local del input
                        column.setFilterValue(''); // Limpia el filtro en la tabla
                        if (inputRef.current) {
                            inputRef.current.focus(); // Vuelve a enfocar el input después de limpiar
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


export default function EdificiosPage() {
    const { hasPermission } = useAuth();
    const [edificios, setEdificios] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);
    const [selectedEdificioForView, setSelectedEdificioForView] = useState(null);
    const [formData, setFormData] = useState(initialFormData);
    const [formMode, setFormMode] = useState('create');
    const [regionesComunas, setRegionesComunas] = useState([]);
    const [trabajadoresList, setTrabajadoresList] = useState([]);
    const [trabajadoresMap, setTrabajadoresMap] = useState({});
    const [isMapModalOpen, setIsMapModalOpen] = useState(false);

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [globalFilter, setGlobalFilter] = useState(''); // Added global filter state
    const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });

    // Debounced RUT values for trabajadores
    const debouncedRut1 = useDebounce(formData.newTrabajador1.rut, 500);
    const debouncedRut2 = useDebounce(formData.newTrabajador2.rut, 500);
    const debouncedRut3 = useDebounce(formData.newTrabajador3.rut, 500);

    useEffect(() => {
        fetchEdificios();
        fetchRegionesComunas();
    }, []);

    useEffect(() => {
        if (isModalOpen || isViewModalOpen) {
            document.body.style.overflow = 'hidden';
            if (isModalOpen && formData.region && formData.comuna) {
                fetchTrabajadores(formData.region, formData.comuna);
            }
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isModalOpen, isViewModalOpen, formData.region, formData.comuna]);

    // Función reutilizable para verificar RUT de trabajadores
    const checkTrabajadorRut = useCallback(async (debouncedRut, trabajadorFieldNum) => {
        // No ejecutar si el modal no está abierto
        if (!isModalOpen) {
            return;
        }
        
        // Obtener el estado actual del trabajador
        const currentTrabajador = formData[`newTrabajador${trabajadorFieldNum}`];
        if (currentTrabajador.isAssigned) {
            return;
        }
        
        const isValid = validateRut(debouncedRut);
        if (isValid && debouncedRut.length > 0) {
            try {
                const cleanRut = debouncedRut.replace(/[.-]/g, '');
                const response = await axios.get(`/api/edificios/trabajadores?action=check-rut&rut=${cleanRut}`);
                if (response.data.exists) {
                    const trabajador = response.data.trabajador;
                    
                    // Verificar si el trabajador está inactivo
                    if (!trabajador.estado) {
                        const result = await Swal.fire({
                            title: 'Trabajador Inactivo',
                            text: `El trabajador ${trabajador.nombre} está inactivo. ¿Deseas agregarlo de todas formas?`,
                            icon: 'warning',
                            showCancelButton: true,
                            confirmButtonText: 'Sí, agregar',
                            cancelButtonText: 'Cancelar'
                        });
                        
                        if (!result.isConfirmed) {
                            // Si el usuario cancela, limpiar el campo
                            setFormData(prev => ({
                                ...prev,
                                [`newTrabajador${trabajadorFieldNum}`]: {
                                    ...prev[`newTrabajador${trabajadorFieldNum}`],
                                    rut: ''
                                }
                            }));
                            return;
                        }
                    }
                    
                    // Verificar si el trabajador pertenece a la misma región y comuna
                    const trabajadorRegion = trabajador.region || 'No definida';
                    const trabajadorComuna = trabajador.comuna || 'No definida';
                    const edificioRegion = formData.region;
                    const edificioComuna = formData.comuna;
                    
                    // Solo mostrar confirmación si ambos tienen región/comuna definida y son diferentes
                    if (trabajador.region && trabajador.comuna && 
                        (trabajadorRegion !== edificioRegion || trabajadorComuna !== edificioComuna)) {
                        // Mostrar confirmación si el trabajador es de otra región/comuna
                        const result = await Swal.fire({
                            title: 'Trabajador de otra región/comuna',
                            text: `El trabajador ${trabajador.nombre} pertenece a ${trabajadorRegion}, ${trabajadorComuna}. El edificio está en ${edificioRegion}, ${edificioComuna}. ¿Desea agregarlo igual?`,
                            icon: 'warning',
                            showCancelButton: true,
                            confirmButtonText: 'Sí, agregar',
                            cancelButtonText: 'Cancelar'
                        });
                        
                        if (!result.isConfirmed) {
                            // Si el usuario cancela, limpiar el campo
                            setFormData(prev => ({
                                ...prev,
                                [`newTrabajador${trabajadorFieldNum}`]: {
                                    ...prev[`newTrabajador${trabajadorFieldNum}`],
                                    rut: ''
                                }
                            }));
                            return;
                        }
                    } else if (!trabajador.region || !trabajador.comuna) {
                        // Si el trabajador no tiene región/comuna definida, mostrar advertencia pero permitir continuar
                        await Swal.fire({
                            title: 'Información incompleta',
                            text: `El trabajador ${trabajador.nombre} no tiene región/comuna definida en el sistema. Se agregará al edificio.`,
                            icon: 'info',
                            confirmButtonText: 'Entendido'
                        });
                    }
                    
                    // Validar que el trabajador no esté ya asignado
                    const isAlreadyAssigned = [1, 2, 3].some(num => 
                        num !== trabajadorFieldNum && formData[`id_trabajador_${num}`] === trabajador.id
                    );
                    
                    if (isAlreadyAssigned) {
                        Swal.fire({
                            icon: 'warning',
                            title: 'Trabajador ya asignado',
                            text: 'Este trabajador ya está asignado a este edificio. No se puede asignar el mismo trabajador múltiples veces.',
                            confirmButtonColor: '#3B82F6'
                        });
                        // Limpiar el campo RUT
                        setFormData(prev => ({
                            ...prev,
                            [`newTrabajador${trabajadorFieldNum}`]: {
                                ...prev[`newTrabajador${trabajadorFieldNum}`],
                                rut: ''
                            }
                        }));
                        return;
                    }
                    
                    setFormData(prev => ({
                        ...prev,
                        [`id_trabajador_${trabajadorFieldNum}`]: trabajador.id,
                        [`newTrabajador${trabajadorFieldNum}`]: {
                            ...prev[`newTrabajador${trabajadorFieldNum}`],
                            isVisible: false,
                            nombre: trabajador.nombre,
                            email: trabajador.email,
                            contacto: trabajador.contacto,
                            cargo: trabajador.cargo,
                            rut: formatRut(trabajador.rut)
                        }
                    }));
                    Swal.fire('Trabajador Encontrado', `Trabajador ${trabajador.nombre} asignado.`, 'success');
                } else {
                    setFormData(prev => ({
                        ...prev,
                        [`id_trabajador_${trabajadorFieldNum}`]: null,
                        [`newTrabajador${trabajadorFieldNum}`]: {
                            ...prev[`newTrabajador${trabajadorFieldNum}`],
                            isVisible: true, // Show fields for new trabajador
                            nombre: '', email: '', contacto: '', cargo: 'conserje' // Clear fields for new entry
                        }
                    }));
                    Swal.fire('Trabajador No Encontrado', 'Por favor, ingrese los datos del nuevo trabajador.', 'info');
                }
            } catch (error) {
                console.error('Error al verificar RUT de trabajador:', error);
                Swal.fire('Error', 'Hubo un problema al verificar el RUT del trabajador. Verifique la consola para más detalles.', 'error');
                setFormData(prev => ({
                    ...prev,
                    [`id_trabajador_${trabajadorFieldNum}`]: null,
                    [`newTrabajador${trabajadorFieldNum}`]: {
                        ...prev[`newTrabajador${trabajadorFieldNum}`],
                        isVisible: false,
                        nombre: '', email: '', contacto: '', cargo: 'conserje'
                    }
                }));
            }
        } else if (debouncedRut.length === 0) {
            setFormData(prev => ({
                ...prev,
                [`id_trabajador_${trabajadorFieldNum}`]: null,
                [`newTrabajador${trabajadorFieldNum}`]: {
                    ...prev[`newTrabajador${trabajadorFieldNum}`],
                    isVisible: false,
                    nombre: '', email: '', contacto: '', cargo: 'conserje'
                }
            }));
        }
    }, [isModalOpen, formData.region, formData.comuna, formData.id_trabajador_1, formData.id_trabajador_2, formData.id_trabajador_3]);

    // Effect to handle debounced RUT changes for trabajador 1
    useEffect(() => {
        if (debouncedRut1 && isModalOpen) {
            checkTrabajadorRut(debouncedRut1, 1);
        }
    }, [debouncedRut1, isModalOpen]);

    // Effect to handle debounced RUT changes for trabajador 2
    useEffect(() => {
        if (debouncedRut2 && isModalOpen) {
            checkTrabajadorRut(debouncedRut2, 2);
        }
    }, [debouncedRut2, isModalOpen]);

    // Effect to handle debounced RUT changes for trabajador 3
    useEffect(() => {
        if (debouncedRut3 && isModalOpen) {
            checkTrabajadorRut(debouncedRut3, 3);
        }
    }, [debouncedRut3, isModalOpen]);


    const fetchEdificios = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/edificios/edificios');
            setEdificios(response.data);
        } catch (error) {
            console.error('Error al obtener edificios:', error);
            Swal.fire('Error', 'No se pudieron cargar los edificios.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchRegionesComunas = async () => {
        try {
            const response = await axios.get('/api/admin_clientes/regiones-comunas');
            const groupedData = response.data.reduce((acc, item) => {
                const existingRegion = acc.find(r => r.region === item.region);
                if (existingRegion) {
                    existingRegion.comunas.push(item.comuna);
                } else {
                    acc.push({ region: item.region, comunas: [item.comuna] });
                }
                return acc;
            }, []);
            setRegionesComunas(groupedData);
        }
        catch (error) {
            console.error('Error al obtener regiones y comunas:', error);
            Swal.fire('Error', 'No se pudieron cargar las regiones y comunas.', 'error');
        }
    };

    const fetchTrabajadores = async (region, comuna) => {
        if (!region || !comuna) {
            setTrabajadoresList([]);
            setTrabajadoresMap({});
            return;
        }
        try {
            const response = await axios.get(`/api/edificios/trabajadores?region=${region}&comuna=${comuna}`);
            setTrabajadoresList(response.data);
            const map = {};
            response.data.forEach(trabajador => {
                map[trabajador.id] = trabajador;
            });
            setTrabajadoresMap(map);
        } catch (error) {
            console.error('Error al obtener trabajadores:', error);
            setTrabajadoresList([]);
            setTrabajadoresMap({});
        }
    };

    const uniqueRegions = useMemo(() => {
        if (!Array.isArray(regionesComunas)) return [];
        return Array.from(new Set(regionesComunas.map(rc => rc.region))).sort();
    }, [regionesComunas]);

    const availableComunas = useMemo(() => {
        if (!formData.region || !Array.isArray(regionesComunas)) return [];
        return regionesComunas.find(rc => rc.region === formData.region)?.comunas || [];
    }, [formData.region, regionesComunas]);

    const trabajadorOptions = useMemo(() => {
        return trabajadoresList.map(trabajador => ({
            value: trabajador.id,
            label: `${trabajador.nombre} (${formatRut(trabajador.rut)})`
        }));
    }, [trabajadoresList]);

    // Envuelve handleOpenModal en useCallback
    const handleOpenModal = useCallback(async (mode, edificio = null) => {
        setFormMode(mode);
        if (mode === 'edit' && edificio) {
            const newTrabajadoresState = {};
            
            // Obtener información completa de los trabajadores asignados
            for (let i = 1; i <= 3; i++) {
                const trabajadorIdKey = `id_trabajador_${i}`;
                
                if (edificio[trabajadorIdKey]) {
                    try {
                        // Obtener información del trabajador desde la API
                        const response = await axios.get(`/api/edificios/trabajadores`);
                        const trabajador = response.data.find(t => t.id === edificio[trabajadorIdKey]);
                        
                        if (trabajador) {
                            newTrabajadoresState[`newTrabajador${i}`] = {
                                rut: formatRut(trabajador.rut) || '',
                                nombre: trabajador.nombre || '',
                                email: trabajador.email || '',
                                contacto: trabajador.contacto || '',
                                cargo: trabajador.cargo || 'conserje',
                                isVisible: false,
                                isAssigned: true // Marcar como asignado para bloquear campos
                            };
                        } else {
                            newTrabajadoresState[`newTrabajador${i}`] = { ...initialFormData[`newTrabajador${i}`] };
                        }
                    } catch (error) {
                        console.error(`Error al obtener trabajador ${i}:`, error);
                        newTrabajadoresState[`newTrabajador${i}`] = { ...initialFormData[`newTrabajador${i}`] };
                    }
                } else {
                    newTrabajadoresState[`newTrabajador${i}`] = { ...initialFormData[`newTrabajador${i}`] };
                }
            }

            setFormData({
                ...edificio,
                ...newTrabajadoresState,
            });
        } else {
            setFormData(initialFormData);
        }
        setIsModalOpen(true);
    }, []);

    const handleCloseModal = () => {
        setIsModalOpen(false);
        // Resetear formData sin disparar validaciones
        setTimeout(() => {
            setFormData(initialFormData);
            setTrabajadoresList([]);
            setTrabajadoresMap({});
        }, 100);
    };

    const handleOpenViewModal = useCallback((edificio) => {
        setSelectedEdificioForView(edificio);
        setIsViewModalOpen(true);
    }, []);

    const handleCloseViewModal = () => {
        setIsViewModalOpen(false);
        setSelectedEdificioForView(null);
    };

    const handleRemoveTrabajador = (trabajadorNum) => {
        setFormData(prev => ({
            ...prev,
            [`id_trabajador_${trabajadorNum}`]: null,
            [`newTrabajador${trabajadorNum}`]: {
                rut: '',
                nombre: '',
                email: '',
                contacto: '',
                cargo: 'conserje',
                isVisible: false,
                isAssigned: false
            }
        }));
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = type === 'checkbox' ? checked : value;
        if (name.startsWith('newTrabajador') && name.endsWith('rut')) {
            finalValue = formatRut(value);
        }
        setFormData(prev => ({ ...prev, [name]: finalValue }));
    };

    const handleRegionChange = (e) => {
        const newRegion = e.target.value;
        setFormData(prev => ({
            ...prev,
            region: newRegion,
            comuna: '',
            id_trabajador_1: null,
            id_trabajador_2: null,
            id_trabajador_3: null,
            newTrabajador1: { ...prev.newTrabajador1, isVisible: false },
            newTrabajador2: { ...prev.newTrabajador2, isVisible: false },
            newTrabajador3: { ...prev.newTrabajador3, isVisible: false },
        }));
    };

    const handleComunaChange = (e) => {
        const newComuna = e.target.value;
        setFormData(prev => ({
            ...prev,
            comuna: newComuna,
            id_trabajador_1: null,
            id_trabajador_2: null,
            id_trabajador_3: null,
            newTrabajador1: { ...prev.newTrabajador1, isVisible: false },
            newTrabajador2: { ...prev.newTrabajador2, isVisible: false },
            newTrabajador3: { ...prev.newTrabajador3, isVisible: false },
        }));
    };

    // Esta función solo actualiza el estado del RUT, la lógica de verificación se mueve al useEffect
    const handleTrabajadorRutChange = (e, trabajadorFieldNum) => {
        const rawRut = e.target.value;
        const formatted = formatRut(rawRut);

        setFormData(prev => ({
            ...prev,
            [`newTrabajador${trabajadorFieldNum}`]: {
                ...prev[`newTrabajador${trabajadorFieldNum}`],
                rut: formatted,
                // isVisible will be handled by the useEffect watching debouncedRutX
                nombre: '', email: '', contacto: '', cargo: 'conserje' // Clear associated data immediately
            },
            [`id_trabajador_${trabajadorFieldNum}`]: null, // Clear assigned ID immediately
        }));
    };


    const handleNewTrabajadorDetailChange = (e, trabajadorFieldNum) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [`newTrabajador${trabajadorFieldNum}`]: {
                ...prev[`newTrabajador${trabajadorFieldNum}`],
                [name]: value
            }
        }));
    };

    const handleTrabajadorSelectChange = (e, trabajadorFieldNum) => {
        const selectedTrabajadorId = e.target.value === "" ? null : parseInt(e.target.value, 10);
        
        // Validar que el trabajador no esté ya asignado en otros campos
        if (selectedTrabajadorId) {
            const isAlreadyAssigned = [1, 2, 3].some(num => {
                if (num === trabajadorFieldNum) return false;
                return formData[`id_trabajador_${num}`] === selectedTrabajadorId || 
                       (formData[`newTrabajador${num}`].isAssigned && 
                        trabajadoresMap[selectedTrabajadorId] && 
                        formData[`newTrabajador${num}`].rut === formatRut(trabajadoresMap[selectedTrabajadorId].rut));
            });
            
            if (isAlreadyAssigned) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Trabajador ya asignado',
                    text: 'Este trabajador ya está asignado a este edificio. No se puede asignar el mismo trabajador múltiples veces.',
                    confirmButtonColor: '#3B82F6'
                });
                return;
            }
        }
        
        setFormData(prev => ({
            ...prev,
            [`id_trabajador_${trabajadorFieldNum}`]: selectedTrabajadorId,
            // Limpiar el formulario de nuevo trabajador si se selecciona uno existente
            [`newTrabajador${trabajadorFieldNum}`]: { ...initialFormData[`newTrabajador${trabajadorFieldNum}`] }
        }));
    };

    // Función para validar si los datos básicos del edificio están completos
    const isEdificioDataComplete = () => {
        return formData.nombre && 
               formData.region && 
               formData.comuna && 
               formData.direccion;
    };

    // Función para manejar la selección de ubicación del mapa
    const handleLocationSelect = (locationData) => {
        console.log('Datos de ubicación recibidos desde modal:', locationData);
        setFormData(prev => {
            const newFormData = {
                ...prev,
                direccion: locationData.address || prev.direccion,
                latitud: locationData.lat,
                longitud: locationData.lng
            };
            console.log('FormData actualizado con coordenadas:', newFormData);
            return newFormData;
        });
        setIsMapModalOpen(false);
    };



    const handleRemoveTrabajadorField = (trabajadorFieldNum) => {
        setFormData(prev => ({
            ...prev,
            [`id_trabajador_${trabajadorFieldNum}`]: null,
            [`newTrabajador${trabajadorFieldNum}`]: { ...initialFormData[`newTrabajador${trabajadorFieldNum}`] },
        }));
    };


    const handleSubmit = async (e) => {
        e.preventDefault();
        Swal.fire({
            title: formMode === 'create' ? 'Creando Edificio...' : 'Actualizando Edificio...',
            html: 'Por favor, espere.',
            didOpen: () => { Swal.showLoading(); },
            allowOutsideClick: false,
        });

        const payload = { ...formData };

        for (let i = 1; i <= 3; i++) {
            const newTrabajadorKey = `newTrabajador${i}`;
            const idTrabajadorField = `id_trabajador_${i}`;

            if (payload[newTrabajadorKey].isVisible && payload[newTrabajadorKey].rut && payload[newTrabajadorKey].nombre) {
                const newTrabajadorPayload = {
                    rut: payload[newTrabajadorKey].rut,
                    nombre: payload[newTrabajadorKey].nombre,
                    email: payload[newTrabajadorKey].email,
                    contacto: payload[newTrabajadorKey].contacto,
                    region: payload.region,
                    comuna: payload.comuna,
                    cargo: payload[newTrabajadorKey].cargo || 'trabajador',
                    estado: true
                };
                try {
                    const newTrabajadorResponse = await axios.post('/api/edificios/trabajadores', newTrabajadorPayload);
                    if (newTrabajadorResponse.data && newTrabajadorResponse.data.id) {
                        payload[idTrabajadorField] = newTrabajadorResponse.data.id;
                    } else {
                        Swal.fire('Error', `No se recibió un ID válido para el nuevo trabajador ${payload[newTrabajadorKey].nombre}.`, 'error');
                        return;
                    }
                } catch (error) {
                    console.error('Error -->', error);
                    Swal.fire('Error', `No se pudo crear el trabajador ${payload[newTrabajadorKey].nombre}. ${error.response?.data?.message || error.message}`, 'error');
                    return;
                }
            }
            // If an existing trabajador was selected, its ID is already in formData[idTrabajadorField]
            // and copied to payload. No further action needed here for existing trabajadores.
        }

        // Clean up temporary UI states before sending
        delete payload.newTrabajador1;
        delete payload.newTrabajador2;
        delete payload.newTrabajador3;

        console.log('Payload enviado al backend:', payload);

        try {
            if (formMode === 'create') {
                await axios.post('/api/edificios/edificios', payload);
                Swal.fire('¡Éxito!', 'Edificio creado exitosamente.', 'success');
            } else {
                await axios.put(`/api/edificios/edificios/${payload.id}`, payload);
                Swal.fire('¡Éxito!', 'Edificio actualizado exitosamente.', 'success');
            }
            fetchEdificios();
            handleCloseModal();
        } catch (error) {
            console.error('Error al guardar edificio:', error.response?.data || error.message);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el edificio.', 'error');
        }
    };

    const handleToggleEstado = async (edificio) => {
        const nuevoEstado = !edificio.estado;
        const accion = nuevoEstado ? 'habilitar' : 'deshabilitar';
        const result = await Swal.fire({
            title: `¿Estás seguro de ${accion} este edificio?`,
            text: `Esta acción cambiará el estado del edificio a "${nuevoEstado ? 'Activo' : 'Inactivo'}".`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: nuevoEstado ? '#22c55e' : '#dc2626',
            cancelButtonColor: '#6b7280',
            confirmButtonText: `Sí, ${accion}`,
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                // Send PUT request to update the state
                await axios.put(`/api/edificios/edificios/${edificio.id}`, { estado: nuevoEstado });
                Swal.fire('Éxito', `El edificio ha sido ${accion === 'habilitar' ? 'habilitado' : 'deshabilitado'} correctamente.`, 'success');
                fetchEdificios(); // Refresh data
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo cambiar el estado del edificio.', 'error');
            }
        }
    };

    const columns = useMemo(() => [
        {
            accessorKey: 'nombre',
            header: 'Nombre',
            cell: info => <span className="font-medium text-gray-900">{info.getValue()}</span>,
            size: 180,
            enableColumnFilter: true, // Enable filter for this column
        },
        {
            accessorKey: 'direccion',
            header: 'Dirección',
            cell: info => info.getValue(),
            size: 180,
            enableColumnFilter: true, // Enable filter for this column
        },
        {
            accessorKey: 'region',
            header: 'Región',
            cell: info => info.getValue(),
            size: 180,
            enableColumnFilter: true, // Enable filter for this column
        },
        {
            accessorKey: 'comuna',
            header: 'Comuna',
            cell: info => info.getValue(),
            size: 140,
            enableColumnFilter: true, // Enable filter for this column
        },
        {
            accessorKey: 'latitud',
            header: 'Latitud',
            cell: info => {
                const lat = info.getValue();
                return lat ? parseFloat(lat).toFixed(6) : 'N/A';
            },
            size: 100,
            enableColumnFilter: false,
        },
        {
            accessorKey: 'longitud',
            header: 'Longitud',
            cell: info => {
                const lng = info.getValue();
                return lng ? parseFloat(lng).toFixed(6) : 'N/A';
            },
            size: 100,
            enableColumnFilter: false,
        },
        {
            accessorKey: 'contacto',
            header: 'Teléfono',
            cell: info => info.getValue(),
            size: 100,
            enableColumnFilter: true, // Enable filter for this column
        },
        {
            id: 'trabajadores_asignados',
            header: 'Trabajadores',
            cell: ({ row }) => {
                const trabajadoresCount = [
                    row.original.trabajador_1_nombre,
                    row.original.trabajador_2_nombre,
                    row.original.trabajador_3_nombre
                ].filter(Boolean).length;

                return (
                    <div className="flex items-center justify-center gap-2">
                        <span>{trabajadoresCount}</span>
                    </div>
                );
            },
            size: 80,
            enableColumnFilter: false, // No filter input for this column
            enableSorting: false,
        },
        {
            accessorKey: 'estado',
            header: 'Estado',
            cell: info => (
                <div className="flex justify-center">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${info.getValue() ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {info.getValue() ? 'Activo' : 'Inactivo'}
                    </span>
                </div>
            ),
            filterFn: (row, columnId, filterValue) => {
                if (filterValue === 'Todos') return true;
                const statusText = row.original.estado ? 'Activo' : 'Inactivo';
                return statusText === filterValue;
            },
            size: 100,
            enableColumnFilter: true, // Enable filter for this column
        },
        {
            id: 'acciones',
            header: 'Acciones',
            cell: ({ row }) => (
                <div className="flex justify-center space-x-2">
                    {hasPermission('EDIFICIOS_EDIFICIOS_ACCESS') && (
                        <>
                            <button onClick={() => handleOpenViewModal(row.original)} className="bg-sky-500 hover:bg-sky-600 text-white p-2 rounded-lg" title="Ver Detalles del Edificio">
                                <Eye size={16} />
                            </button>
                            <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Edificio">
                                <Edit size={16} />
                            </button>
                            {/* Botones Habilitar/Deshabilitar con validación de permiso */}
                            {hasPermission('EDIFICIOS_EDIFICIOS_EDIT') && (
                                row.original.estado ? (
                                    <button onClick={() => handleToggleEstado(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Deshabilitar Edificio">
                                        <Ban size={16} />
                                    </button>
                                ) : (
                                    <button onClick={() => handleToggleEstado(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Habilitar Edificio">
                                        <CheckCircle size={16} />
                                    </button>
                                )
                            )}
                        </>
                    )}
                </div>
            ),
            enableSorting: false,
            enableColumnFilter: false,
            size: 130,
        },
    ], [handleOpenModal, handleOpenViewModal, handleToggleEstado, hasPermission, uniqueRegions]);

    const table = useReactTable({
        data: edificios,
        columns,
        state: {
            columnFilters,
            sorting,
            globalFilter, // Include global filter state
            pagination,
        },
        onColumnFiltersChange: setColumnFilters,
        onSortingChange: setSorting,
        onGlobalFilterChange: setGlobalFilter, // Handle global filter changes
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        manualPagination: false,
        manualFiltering: false,
        manualSorting: false,
        initialState: {
            columnVisibility: {
                // Puedes ocultar columnas aquí si es necesario
            }
        },
    });

    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
                <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Edificios</h1>
                <div className="flex space-x-3 self-end md:self-center">
                    <input
                        type="text"
                        placeholder="Buscar en todos los campos..."
                        value={table.getState().globalFilter ?? ''}
                        onChange={(e) => table.setGlobalFilter(e.target.value)}
                        className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                    />
                    {hasPermission('EDIFICIOS_EDIFICIOS_CREATE') && (
                        <button onClick={() => handleOpenModal('create')} className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300">
                            Añadir Edificio
                        </button>
                    )}
                </div>
            </div>

            <div className="flex-grow overflow-x-auto bg-white rounded-xl shadow-md mt-2" style={{ height: 'calc(90vh - 10rem)' }}>
                <table className="min-w-full divide-y divide-gray-200 table-fixed" style={{ width: table.getTotalSize() }}>
                    <thead className="bg-gray-100">
                            {/* Fila de Encabezados de Columna y Ordenación */}
                            {table.getHeaderGroups().map(headerGroup => (
                                <tr key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <th key={header.id} colSpan={header.colSpan} className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase" style={{ width: header.getSize() }}>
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
                            {/* Fila de Filtros de Columna */}
                            {table.getHeaderGroups().map(headerGroup => (
                                <tr key={`${headerGroup.id}-filters`}>
                                    {headerGroup.headers.map(header => (
                                        <th key={`${header.id}-filter`} colSpan={header.colSpan} className="py-2 px-4 text-left text-xs font-semibold text-gray-600 uppercase" style={{ width: header.getSize() }}>
                                            {header.column.getCanFilter() && (
                                                header.id === 'estado' ? (
                                                    <select
                                                        onChange={e => header.column.setFilterValue(e.target.value || undefined)}
                                                        value={(header.column.getFilterValue() ?? 'Todos')}
                                                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                                                        onClick={e => e.stopPropagation()} // Prevent sorting when clicking on select
                                                    >
                                                        <option value="Todos">Todos</option>
                                                        <option value="Activo">Activo</option>
                                                        <option value="Inactivo">Inactivo</option>
                                                    </select>
                                                ) : header.id === 'region' ? ( // Special handling for 'region' to use select
                                                    <select
                                                        onChange={e => header.column.setFilterValue(e.target.value || undefined)}
                                                        value={(header.column.getFilterValue() ?? 'Todos')}
                                                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                                                        onClick={e => e.stopPropagation()}
                                                    >
                                                        <option value="Todos">Todos</option>
                                                        {uniqueRegions.map(region => (
                                                            <option key={region} value={region}>{region}</option>
                                                        ))}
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
                                        <td key={cell.id} className="py-2 px-4 text-sm text-gray-900 font-medium truncate" style={{ width: cell.column.getSize() }}>
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                            {table.getRowModel().rows.length === 0 && (
                                <tr>
                                    <td colSpan={columns.length} className="text-center py-4 text-gray-500">
                                        No se encontraron edificios.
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
                        <button onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
                            <ChevronsLeft size={16} />
                        </button>
                        <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
                            <ChevronLeft size={16} />
                        </button>
                        <span className="px-3 py-1 text-sm text-gray-700 self-center">
                            Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount() > 0 ? table.getPageCount() : 1}
                        </span>
                        <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
                            <ChevronRight size={16} />
                        </button>
                        <button onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
                            <ChevronsRight size={16} />
                        </button>
                    </div>
                </div>

                {isModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-gray-50 p-8 rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col">
                            <div className="flex justify-between items-center mb-2 border-b pb-2">
                                <h2 className="text-3xl font-bold text-gray-900">{formMode === 'create' ? 'Añadir Nuevo Edificio' : 'Editar Edificio'}</h2>
                                <button onClick={handleCloseModal} className="text-gray-400 hover:text-gray-600"><X size={28} /></button>
                            </div>
                            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto pr-4 -mr-4">
                                {/* Sección de Datos del Edificio */}
                                <div className="p-6 border rounded-xl bg-white shadow-sm mb-6">
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center mb-4">
                                        <Building2 size={20} className="mr-2 text-indigo-600"/>Datos del Edificio
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        <div>
                                            <label htmlFor="nombre" className="block text-sm font-medium text-gray-900">Nombre del Edificio</label>
                                            <input type="text" id="nombre" name="nombre" value={formData.nombre || ''} onChange={handleChange} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" />
                                        </div>
                                        <div>
                                            <label htmlFor="email" className="block text-sm font-medium text-gray-900">Email</label>
                                            <input type="email" id="email" name="email" value={formData.email || ''} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" />
                                        </div>
                                        <div>
                                            <label htmlFor="contacto" className="block text-sm font-medium text-gray-900">Contacto</label>
                                            <input type="text" id="contacto" name="contacto" value={formData.contacto || ''} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" />
                                        </div>
                                        <div>
                                            <label htmlFor="region" className="block text-sm font-medium text-gray-900">Región</label>
                                            <select id="region" name="region" value={formData.region || ''} onChange={handleRegionChange} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900">
                                                <option value="">Seleccionar Región...</option>
                                                {uniqueRegions.map(r => (
                                                    <option key={r} value={r}>{r}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="comuna" className="block text-sm font-medium text-gray-900">Comuna</label>
                                            <select id="comuna" name="comuna" value={formData.comuna || ''} onChange={handleComunaChange} required disabled={!formData.region} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 disabled:bg-gray-100">
                                                <option value="">Seleccionar Comuna...</option>
                                                {availableComunas.map(c => (
                                                    <option key={c} value={c}>{c}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="direccion" className="block text-sm font-medium text-gray-900">Dirección</label>
                                            <div className="flex gap-2">
                                                <input type="text" id="direccion" name="direccion" value={formData.direccion || ''} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" />
                                                <button
                                                    type="button"
                                                    onClick={() => setIsMapModalOpen(true)}
                                                    disabled={!formData.region || !formData.comuna}
                                                    className="mt-1 px-3 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-1"
                                                    title="Seleccionar ubicación en el mapa"
                                                >
                                                    <MapPin size={16} />
                                                </button>
                                            </div>
                                        </div>
                                        <div>
                                            <label htmlFor="pisos" className="block text-sm font-medium text-gray-900">Pisos</label>
                                            <input type="number" id="pisos" name="pisos" value={formData.pisos || ''} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" />
                                        </div>
                                        {formData.latitud && formData.longitud && (
                                            <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-md">
                                                <p className="text-sm text-green-800">
                                                    <strong>Coordenadas seleccionadas:</strong><br/>
                                                    Latitud: {typeof formData.latitud === 'number' ? formData.latitud.toFixed(8) : parseFloat(formData.latitud).toFixed(8)}<br/>
                                                    Longitud: {typeof formData.longitud === 'number' ? formData.longitud.toFixed(8) : parseFloat(formData.longitud).toFixed(8)}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Secciones para Trabajadores - Mostrar los tres campos cuando los datos del edificio están completos o en modo edición */}
                                {(isEdificioDataComplete() || formMode === 'edit') && [1, 2, 3].map(num => (
                                    <div key={num} className="p-6 border rounded-xl bg-white shadow-sm mb-6 relative">
                                            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><User size={20} className="mr-2 text-indigo-600"/> Trabajador {num}</h3>
                                            {(formData[`id_trabajador_${num}`] || formData[`newTrabajador${num}`].isVisible || formData[`newTrabajador${num}`].isAssigned) && !(formMode === 'create' && num === 1) && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveTrabajador(num)}
                                                    className="absolute top-4 right-4 text-red-500 hover:text-red-700"
                                                    title="Remover Trabajador"
                                                >
                                                    <X size={20} />
                                                </button>
                                            )}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                                <div>
                                                    <label htmlFor={`trabajador_rut_${num}`} className="block text-sm font-medium text-gray-900">RUT Trabajador {num}</label>
                                                    <input
                                                        type="text"
                                                        id={`trabajador_rut_${num}`}
                                                        name={`trabajador_rut_${num}`}
                                                        value={formData[`newTrabajador${num}`].rut}
                                                        onChange={(e) => handleTrabajadorRutChange(e, num)}
                                                        placeholder="Ingrese RUT del trabajador"
                                                        disabled={formData[`newTrabajador${num}`].isAssigned}
                                                        className={`mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 ${
                                                            formData[`newTrabajador${num}`].isAssigned ? 'bg-gray-100 cursor-not-allowed' : ''
                                                        }`}
                                                    />
                                                </div>
                                                
                                                {formData[`newTrabajador${num}`].isAssigned && (
                                                    <>
                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-900">Nombre</label>
                                                            <input
                                                                type="text"
                                                                value={formData[`newTrabajador${num}`].nombre}
                                                                disabled
                                                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 bg-gray-100 cursor-not-allowed"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-900">Cargo</label>
                                                            <input
                                                                type="text"
                                                                value={formData[`newTrabajador${num}`].cargo}
                                                                disabled
                                                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 bg-gray-100 cursor-not-allowed"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-900">Email</label>
                                                            <input
                                                                type="email"
                                                                value={formData[`newTrabajador${num}`].email}
                                                                disabled
                                                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 bg-gray-100 cursor-not-allowed"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-900">Contacto</label>
                                                            <input
                                                                type="text"
                                                                value={formData[`newTrabajador${num}`].contacto}
                                                                disabled
                                                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 bg-gray-100 cursor-not-allowed"
                                                            />
                                                        </div>
                                                    </>
                                                )}

                                            {!formData[`newTrabajador${num}`].isAssigned && (
                                                    <div>
                                                        <label htmlFor={`select_trabajador_${num}`} className="block text-sm font-medium text-gray-900">Seleccionar Trabajador existente</label>
                                                        <select
                                                            id={`select_trabajador_${num}`}
                                                            name={`select_trabajador_${num}`}
                                                            value={formData[`id_trabajador_${num}`] || ''}
                                                            onChange={(e) => handleTrabajadorSelectChange(e, num)}
                                                            disabled={!formData.region || !formData.comuna || trabajadoresList.length === 0}
                                                            className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 disabled:bg-gray-100"
                                                        >
                                                            <option value="">{trabajadoresList.length > 0 ? 'Seleccionar Trabajador...' : 'No hay trabajadores disponibles en esta región/comuna'}</option>
                                                            {trabajadorOptions.map(option => (
                                                                <option key={option.value} value={option.value}>{option.label}</option>
                                                            ))}
                                                        </select>

                                                    </div>
                                                )}

                                                {formData[`newTrabajador${num}`].isVisible && (
                                                    <div className="space-y-3 border-t pt-3 mt-3 border-gray-200 col-span-full">
                                                        <div className="flex justify-between items-center">
                                                            <p className="text-sm font-semibold text-indigo-700">Datos para Nuevo Trabajador:</p>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setFormData(prev => ({
                                                                        ...prev,
                                                                        [`newTrabajador${num}`]: {
                                                                            ...initialFormData[`newTrabajador${num}`],
                                                                            isVisible: false
                                                                        }
                                                                    }));
                                                                }}
                                                                className="text-red-500 hover:text-red-700 text-sm font-medium"
                                                            >
                                                                Cancelar
                                                            </button>
                                                        </div>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                            <div>
                                                                <label htmlFor={`new_trabajador_${num}_nombre`} className="block text-sm font-medium text-gray-900">Nombre</label>
                                                                <input
                                                                    type="text"
                                                                    id={`new_trabajador_${num}_nombre`}
                                                                    name="nombre"
                                                                    value={formData[`newTrabajador${num}`].nombre}
                                                                    onChange={(e) => handleNewTrabajadorDetailChange(e, num)}
                                                                    required={formData[`newTrabajador${num}`].isVisible}
                                                                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label htmlFor={`new_trabajador_${num}_email`} className="block text-sm font-medium text-gray-900">Email</label>
                                                                <input
                                                                    type="email"
                                                                    id={`new_trabajador_${num}_email`}
                                                                    name="email"
                                                                    value={formData[`newTrabajador${num}`].email}
                                                                    onChange={(e) => handleNewTrabajadorDetailChange(e, num)}
                                                                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label htmlFor={`new_trabajador_${num}_contacto`} className="block text-sm font-medium text-gray-900">Contacto</label>
                                                                <input
                                                                    type="text"
                                                                    id={`new_trabajador_${num}_contacto`}
                                                                    name="contacto"
                                                                    value={formData[`newTrabajador${num}`].contacto}
                                                                    onChange={(e) => handleNewTrabajadorDetailChange(e, num)}
                                                                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label htmlFor={`new_trabajador_${num}_cargo`} className="block text-sm font-medium text-gray-900">Cargo</label>
                                                                <select
                                                                    id={`new_trabajador_${num}_cargo`}
                                                                    name="cargo"
                                                                    value={formData[`newTrabajador${num}`].cargo}
                                                                    onChange={(e) => handleNewTrabajadorDetailChange(e, num)}
                                                                    required={formData[`newTrabajador${num}`].isVisible}
                                                                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900"
                                                                >
                                                                    <option value="conserje">Conserje</option>
                                                                    <option value="mayordomo">Mayordomo</option>
                                                                    <option value="administrador">Administrador</option>
                                                                </select>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                ))}

                                {/* Mensaje informativo cuando los datos del edificio no están completos */}
                                {!isEdificioDataComplete() && formMode === 'create' && (
                                    <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg mt-4">
                                        <div className="flex items-center">
                                            <svg className="w-5 h-5 text-blue-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                                            </svg>
                                            <p className="text-sm text-blue-700">
                                                Complete los datos básicos del edificio (Nombre, Región, Comuna y Dirección) para habilitar la sección de trabajadores.
                                            </p>
                                        </div>
                                    </div>
                                )}


                                <div className="flex justify-between items-center mt-4 pt-4 border-t">
                                    <label className="flex items-center">
                                        <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500" />
                                        <span className="ml-3 text-sm font-medium text-gray-900">Activo</span>
                                    </label>
                                    <div className="flex space-x-4">
                                        <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 font-bold py-2 px-5 rounded-lg hover:bg-gray-300">Cancelar</button>
                                        <button type="submit" className="bg-indigo-600 text-white font-bold py-2 px-5 rounded-lg hover:bg-indigo-700">
                                            {formMode === 'create' ? 'Crear Edificio' : 'Guardar Cambios'}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Modal para Ver Detalles del Edificio */}
                {isViewModalOpen && selectedEdificioForView && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-gray-50 p-8 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col">
                            <div className="flex justify-between items-center mb-4 border-b pb-2">
                                <h2 className="text-3xl font-bold text-gray-900">Detalles del Edificio</h2>
                                <button onClick={handleCloseViewModal} className="text-gray-400 hover:text-gray-600"><X size={28} /></button>
                            </div>
                            <div className="flex-1 overflow-y-auto pr-4 -mr-4 space-y-6">
                                {/* Sección de Datos del Edificio */}
                                <div className="p-6 border rounded-xl bg-white shadow-sm">
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center mb-4">
                                        <Building2 size={20} className="mr-2 text-indigo-600"/>Información General
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div><p className="text-sm font-medium text-gray-700">Nombre:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView.nombre}</p></div>
                                        <div><p className="text-sm font-medium text-gray-700">Email:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView.email || 'N/A'}</p></div>
                                        <div><p className="text-sm font-medium text-gray-700">Contacto:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView.contacto || 'N/A'}</p></div>
                                        <div><p className="text-sm font-medium text-gray-700">Región:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView.region || 'N/A'}</p></div>
                                        <div><p className="text-sm font-medium text-gray-700">Comuna:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView.comuna || 'N/A'}</p></div>
                                        <div><p className="text-sm font-medium text-gray-700">Dirección:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView.direccion || 'N/A'}</p></div>
                                        <div><p className="text-sm font-medium text-gray-700">Pisos:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView.pisos || 'N/A'}</p></div>
                                        <div><p className="text-sm font-medium text-gray-700">Estado:</p><p className={`font-semibold ${selectedEdificioForView.estado ? 'text-green-600' : 'text-red-600'}`}>{selectedEdificioForView.estado ? 'Activo' : 'Inactivo'}</p></div>
                                    </div>
                                </div>

                                {/* Secciones de Trabajadores Asignados */}
                                {[1, 2, 3].map(num => (
                                    selectedEdificioForView[`trabajador_${num}_nombre`] && (
                                        <div key={num} className="p-6 border rounded-xl bg-white shadow-sm">
                                            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><User size={20} className="mr-2 text-indigo-600"/> Trabajador {num}</h3>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div><p className="text-sm font-medium text-gray-700">Nombre:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView[`trabajador_${num}_nombre`]}</p></div>
                                                <div><p className="text-sm font-medium text-gray-700">RUT:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView[`trabajador_${num}_rut`] || 'N/A'}</p></div>
                                                <div><p className="text-sm font-medium text-gray-700">Email:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView[`trabajador_${num}_email`] || 'N/A'}</p></div>
                                                <div><p className="text-sm font-medium text-gray-700">Contacto:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView[`trabajador_${num}_contacto`] || 'N/A'}</p></div>
                                                <div><p className="text-sm font-medium text-gray-700">Cargo:</p><p className="text-gray-900 font-semibold">{selectedEdificioForView[`trabajador_${num}_cargo`] || 'N/A'}</p></div>
                                                <div><p className="text-sm font-medium text-gray-700">Estado:</p><p className={`font-semibold ${selectedEdificioForView[`trabajador_${num}_estado`] ? 'text-green-600' : 'text-red-600'}`}>{selectedEdificioForView[`trabajador_${num}_estado`] ? 'Activo' : 'Inactivo'}</p></div>
                                            </div>
                                        </div>
                                    )
                                ))}
                                {!selectedEdificioForView.trabajador_1_nombre && !selectedEdificioForView.trabajador_2_nombre && !selectedEdificioForView.trabajador_3_nombre && (
                                    <div className="p-6 border rounded-xl bg-white shadow-sm text-center text-gray-600">
                                        No hay trabajadores asignados a este edificio.
                                    </div>
                                )}
                            </div>
                            <div className="flex justify-end space-x-3 pt-4 border-t mt-6">
                                <button type="button" onClick={handleCloseViewModal} className="bg-gray-200 text-gray-800 font-bold px-5 py-2 rounded-lg hover:bg-gray-300">Cerrar</button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Modal de Selección de Ubicación en Mapa */}
                <MapSelector
                    isOpen={isMapModalOpen}
                    onClose={() => setIsMapModalOpen(false)}
                    onLocationSelect={handleLocationSelect}
                    region={formData.region}
                    comuna={formData.comuna}
                    initialAddress={formData.direccion}
                />
        </AuthGuard>
    );
}