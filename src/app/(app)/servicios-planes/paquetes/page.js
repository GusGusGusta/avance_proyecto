'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import QRCode from 'qrcode';
import { Package, Building2, Calendar, Tablet } from 'lucide-react';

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

export default function PaquetesPage() {
    const [paquetes, setPaquetes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [chipSearchTerm, setChipSearchTerm] = useState(''); // New state for chip search
    const [statusFilter, setStatusFilter] = useState('');
    const [selectedPackage, setSelectedPackage] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [assignFormData, setAssignFormData] = useState({
        ownerName: '',
        ownerRut: '',
        contactPhone: '',
        address: '',
        executiveName: '',
        region: '',
        comuna: ''
    });
    const [regiones, setRegiones] = useState([]);
    const [comunas, setComunas] = useState([]);
    const [comercioSuggestions, setComercioSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [searchingComercios, setSearchingComercios] = useState(false);
    const [isComercioSelected, setIsComercioSelected] = useState(false); // New state to track selection

    const debouncedOwnerName = useDebounce(assignFormData.ownerName, 300);
    const debouncedChipSearchTerm = useDebounce(chipSearchTerm, 300); // Debounce for chip search

    // Cargar chips para cada paquete al cargar la página
    const loadChipsForPackages = useCallback(async (packages) => {
        const packagesWithChips = await Promise.all(
            packages.map(async (pkg) => {
                try {
                    const response = await axios.get(`/api/servicios/paquetes/${pkg.id}/chips`);
                    return {
                        ...pkg,
                        chips: response.data.chips || []
                    };
                } catch (error) {
                    console.error(`Error al cargar chips para paquete ${pkg.id}:`, error);
                    return {
                        ...pkg,
                        chips: []
                    };
                }
            })
        );
        return packagesWithChips;
    }, []);

    const fetchPaquetes = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/servicios/paquetes');
            const packagesWithChips = await loadChipsForPackages(response.data);
            setPaquetes(packagesWithChips);
        } catch (error) {
            console.error('Error al cargar paquetes:', error);
            Swal.fire('Error', 'No se pudieron cargar los paquetes.', 'error');
        } finally {
            setLoading(false);
        }
    }, [loadChipsForPackages]);

    const fetchRegiones = useCallback(async () => {
        try {
            const response = await axios.get('/api/admin_clientes/regiones-comunas');
            const regionesUnicas = [...new Set(response.data.map(item => item.region))];
            setRegiones(regionesUnicas);
        } catch (error) {
            console.error('Error al cargar regiones:', error);
            Swal.fire('Error', 'No se pudieron cargar las regiones.', 'error');
        }
    }, []);

    const fetchComunas = useCallback(async (regionName) => {
        if (!regionName) {
            setComunas([]);
            return;
        }
        try {
            const response = await axios.get('/api/admin_clientes/regiones-comunas');
            const comunasFiltradas = response.data
                .filter(item => item.region === regionName)
                .map(item => item.comuna);
            setComunas(comunasFiltradas);
        } catch (error)  {
            console.error('Error al cargar comunas:', error);
        }
    }, []);

    const searchComercios = useCallback(async (query, region, comuna = '') => {
        if (!query || query.length < 2 || !region) {
            setComercioSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        setSearchingComercios(true);
        try {
            const params = new URLSearchParams({
                // CHANGED: Use 'q' as the parameter name for the search term
                q: query,
                region: region,
                limit: 10
            });

            if (comuna) {
                params.append('comuna', comuna);
            }

            // Correct path based on your provided API files:
            const response = await axios.get(`/api/clientes/comercios/search?${params}`);
            setComercioSuggestions(response.data || []); // `search.js` returns results directly, not in a `comercios` key
            setShowSuggestions(true);
        } catch (error) {
            console.error('Error al buscar comercios:', error);
            setComercioSuggestions([]);
            setShowSuggestions(false);
        } finally {
            setSearchingComercios(false);
        }
    }, []);

    // Modificado para evitar la reaparición de la lista
    useEffect(() => {
        // Solo buscar si no hay una selección activa y el término de búsqueda debounced existe
        if (!isComercioSelected && debouncedOwnerName && assignFormData.region) {
            searchComercios(debouncedOwnerName, assignFormData.region, assignFormData.comuna);
        } else if (isComercioSelected) {
            // Si un comercio acaba de ser seleccionado, simplemente ocultar las sugerencias.
            // NO se resetea isComercioSelected aquí; se reseteará cuando el usuario empiece a escribir de nuevo.
            setComercioSuggestions([]);
            setShowSuggestions(false);
        } else {
            // Si no hay término debounced o región, limpiar las sugerencias
            setComercioSuggestions([]);
            setShowSuggestions(false);
        }
    }, [debouncedOwnerName, assignFormData.region, assignFormData.comuna, searchComercios, isComercioSelected]);


    useEffect(() => {
        fetchPaquetes();
        fetchRegiones();
    }, [fetchPaquetes, fetchRegiones]);

    useEffect(() => {
        if (assignFormData.region) {
            fetchComunas(assignFormData.region);
        }
    }, [assignFormData.region, fetchComunas]);

    const filteredPaquetes = useMemo(() => {
        const lowerCaseSearchTerm = searchTerm.toLowerCase();
        const lowerCaseChipSearchTerm = debouncedChipSearchTerm.toLowerCase();

        return paquetes.filter(pkg => {
            const matchesPackageName = pkg.nombre_paquete.toLowerCase().includes(lowerCaseSearchTerm);
            const matchesStatus = statusFilter === '' || pkg.estado === statusFilter;

            const matchesChip = pkg.chips && pkg.chips.some(chip =>
                chip.serie.toLowerCase().includes(lowerCaseChipSearchTerm)
            );

            // If a chip search term is present, both package name/status and chip search must match
            // If no chip search term, only package name/status needs to match
            return matchesPackageName && matchesStatus && (lowerCaseChipSearchTerm === '' || matchesChip);
        });
    }, [paquetes, searchTerm, statusFilter, debouncedChipSearchTerm]);

    const getStatusColor = (status) => {
        const colors = {
            'CREADO': 'bg-blue-100 text-blue-800',
            'ASIGNADO': 'bg-green-100 text-green-800',
            'PROCESANDO': 'bg-yellow-100 text-yellow-800',
            'COMPLETADO': 'bg-purple-100 text-purple-800',
            'CANCELADO': 'bg-red-100 text-red-800',
            'EN_USO': 'bg-yellow-100 text-yellow-800',
            'BAJA': 'bg-gray-100 text-gray-800'
        };
        return colors[status] || 'bg-gray-100 text-gray-800';
    };

    const getChipStatusColor = (status) => {
        const colors = {
            'ACTIVO': 'bg-green-100 text-green-800',
            'ASIGNADO': 'bg-blue-100 text-blue-800',
            'PROCESANDO': 'bg-yellow-100 text-yellow-800',
            'INACTIVO': 'bg-gray-100 text-gray-800'
        };
        return colors[status] || 'bg-gray-100 text-gray-800';
    };

    const renderPackageCard = (pkg) => {
        const totalChips = pkg.chips ? pkg.chips.length : 0;
        const creationDate = pkg.fecha_creacion ? new Date(pkg.fecha_creacion).toLocaleString('es-CL') : 'N/A';
        const assignmentDate = pkg.fecha_asignacion ? new Date(pkg.fecha_asignacion).toLocaleString('es-CL') : 'N/A';

        let cardStatusClass = '';
        switch (pkg.estado) {
            case 'CREADO':
                cardStatusClass = 'border-blue-300'; // Mimic PHP's 'status-creado' border
                break;
            case 'ASIGNADO':
                cardStatusClass = 'border-green-300'; // Mimic PHP's 'status-asignado' border
                break;
            default:
                cardStatusClass = 'border-gray-200';
        }

        return (
            // Replicating the 'card' style from paquetes.php
            <div key={pkg.id} className={`bg-white rounded-lg shadow-md border ${cardStatusClass} p-4 text-black`}>
                <div className="border-b border-gray-200 pb-2 mb-2">
                    <h3 className="text-lg font-semibold text-gray-800">{pkg.nombre_paquete}</h3>
                    <span className={`text-sm font-medium ${getStatusColor(pkg.estado)} px-2 py-1 rounded-full`}>
                        {pkg.estado}
                    </span>
                </div>
                <div className="card-body mt-2">
                    {pkg.estado === 'ASIGNADO' ? (
                        <>
                            <p className="text-gray-700 text-sm"><strong>Asignado a:</strong> {pkg.propietario_asignado || 'N/A'}</p>
                            <p className="text-gray-600 text-xs"><strong>RUT Comercio:</strong> {pkg.rut_comercio_asignado || 'N/A'}</p>
                            <p className="text-gray-600 text-xs"><strong>Contacto:</strong> {pkg.contacto_asignacion || 'N/A'}</p>
                            <p className="text-gray-600 text-xs"><strong>Dirección:</strong> {pkg.direccion_asignacion || 'N/A'}</p>
                            <p className="text-gray-600 text-xs"><strong>Ejecutivo:</strong> {pkg.ejecutivo_digisales || 'N/A'}</p>
                            <p className="text-gray-600 text-xs"><strong>Fecha:</strong> {assignmentDate}</p>
                        </>
                    ) : (
                        <>
                            <p className="text-gray-700 text-sm">Este paquete está disponible para asignación.</p>
                            <p className="text-gray-600 text-xs mt-1">Creado el: {creationDate}</p>
                        </>
                    )}
                    <p className="mt-2 text-gray-700"><strong>Chips ({totalChips}):</strong></p>
                    {/* Replicating the 'item-list' style */}
                    <ul className="item-list max-h-24 overflow-y-auto border border-gray-200 rounded p-2 text-sm text-black">
                        {pkg.chips && pkg.chips.length > 0 ? (
                            pkg.chips.map((chip, index) => (
                                <li key={index} className="flex justify-between items-center py-1">
                                    <span>{chip.serie}</span>
                                    <span className={`${getChipStatusColor(chip.estado_individual)} px-2 py-0.5 rounded-full text-xs`}>{chip.estado_individual}</span>
                                </li>
                            ))
                        ) : (
                            <li>No hay chips en este paquete.</li>
                        )}
                    </ul>
                </div>
                <div className="flex justify-end space-x-2 mt-4">
                    {pkg.estado === 'ASIGNADO' ? (
                        <button
                            onClick={() => viewPackageDetails(pkg)}
                            className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors" // btn-secondary
                        >
                            Ver Detalles
                        </button>
                    ) : (
                        <button
                            onClick={() => openAssignModal(pkg)}
                            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors" // btn-primary
                        >
                            Asignar Paquete
                        </button>
                    )}
                     <button
                        onClick={() => downloadQRCode(pkg.nombre_paquete)}
                        className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded transition-colors"
                        title="Descargar Código QR del paquete"
                    >
                        QR
                    </button>
                </div>
            </div>
        );
    };

    const viewPackageDetails = async (pkg) => {
        try {
            // Cargar los chips del paquete desde la API
            const response = await axios.get(`/api/servicios/paquetes/${pkg.id}/chips`);
            const packageWithChips = {
                ...pkg,
                chips: response.data.chips
            };
            setSelectedPackage(packageWithChips);
            setShowModal(true);
        } catch (error) {
            console.error('Error al cargar chips del paquete:', error);
            Swal.fire('Error', 'No se pudieron cargar los detalles del paquete', 'error');
        }
    };

    const openAssignModal = (pkg) => {
        setSelectedPackage(pkg);
        setShowAssignModal(true);
        setAssignFormData({
            ownerName: '',
            ownerRut: '',
            contactPhone: '',
            address: '',
            executiveName: '',
            region: '',
            comuna: ''
        });
        setIsComercioSelected(false); // Reset the flag when opening the modal
    };

    const handleAssignFormChange = (e) => {
        const { name, value } = e.target;
        setAssignFormData(prev => ({
            ...prev,
            [name]: value
        }));
        if (name === 'ownerName') {
            // Solo setear a false si el usuario está escribiendo activamente
            // Si isComercioSelected es true y el usuario escribe, significa que está iniciando una nueva búsqueda.
            if (isComercioSelected) {
                setIsComercioSelected(false);
            }
        }
        if (name === 'region') {
            setAssignFormData(prev => ({
                ...prev,
                comuna: ''
            }));
        }
    };

    const selectComercio = (comercio) => {
        setAssignFormData(prev => ({
            ...prev,
            ownerName: comercio.nombre_comercio,
            ownerRut: comercio.rut,
            contactPhone: comercio.contacto || '',
            address: comercio.direccion || ''
        }));
        setShowSuggestions(false);
        setIsComercioSelected(true); // Establece el flag a true al seleccionar
    };

    const assignPackage = async () => {
        if (!selectedPackage) return;

        const { ownerName, ownerRut, contactPhone, address, executiveName, region, comuna } = assignFormData;

        if (!ownerName || !ownerRut || !contactPhone || !address || !executiveName || !region) {
            Swal.fire('Error', 'Todos los campos son obligatorios excepto comuna.', 'error');
            return;
        }

        try {
            // Asegúrate de enviar nombre_paquete, que es requerido por el backend
            await axios.put(`/api/servicios/paquetes/${selectedPackage.id}`, {
                nombre_paquete: selectedPackage.nombre_paquete, // <-- Campo agregado
                propietario_asignado: ownerName,
                rut_comercio_asignado: ownerRut,
                contacto_asignacion: contactPhone,
                direccion_asignacion: address,
                ejecutivo_digisales: executiveName,
                estado: 'ASIGNADO'
            });

            Swal.fire('Éxito', 'Paquete asignado correctamente.', 'success');
            setShowAssignModal(false);
            fetchPaquetes();
        } catch (error) {
            console.error('Error al asignar paquete:', error);
            Swal.fire('Error', 'No se pudo asignar el paquete.', 'error');
        }
    };

    const downloadQRCode = async (packageName) => {
        try {
            const qrData = `DIGISALES_PKG_${packageName}_${Date.now()}`;

            const qrDataURL = await QRCode.toDataURL(qrData, {
                width: 512,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                },
                errorCorrectionLevel: 'H'
            });

            const link = document.createElement('a');
            link.href = qrDataURL;
            link.download = `${packageName}_qr.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            Swal.fire('Éxito', 'Código QR descargado correctamente.', 'success');
        } catch (error) {
            console.error('Error al generar QR:', error);
            Swal.fire('Error', 'No se pudo generar el código QR.', 'error');
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center min-h-screen bg-gray-100 text-black">
                <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600"></div>
                <p className="ml-4 text-gray-700">Cargando paquetes...</p>
            </div>
        );
    }

    return (
        <div className=" px-4 py-8 text-black">
            {/* Header and Refresh Button - Kept from previous page.js output as requested */}
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-4xl font-extrabold text-black">Gestión de Paquetes</h1>
                <button
                    onClick={fetchPaquetes}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg transition-colors duration-200 shadow-md hover:shadow-lg flex items-center gap-2"
                >
                    <Package size={20} /> Actualizar Lista
                </button>
            </div>

            {/* Search Area - Styled to mimic paquetes.php */}
            <div className="search-area mt-6 mb-8 p-4 bg-gray-50 rounded-lg shadow-inner flex flex-col md:flex-row items-stretch md:items-end gap-4 text-black">
                <div className="form-group mb-0 flex-1">
                    <label htmlFor="package-search-input" className="block text-gray-700 text-sm font-semibold mb-1">Buscar Paquete:</label>
                    <div className="relative">
                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">📦</span> {/* Icon for package search */}
                        <input
                            type="search"
                            id="package-search-input"
                            placeholder="Nombre Paquete..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black placeholder-gray-500"
                        />
                    </div>
                </div>
                <div className="form-group mb-0 flex-1">
                    <label htmlFor="chip-search-input" className="block text-gray-700 text-sm font-semibold mb-1">Buscar Chip:</label>
                    <div className="relative">
                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">📱</span> {/* Icon for chip search */}
                        <input
                            type="search"
                            id="chip-search-input"
                            placeholder="Serie de Chip..."
                            value={chipSearchTerm}
                            onChange={(e) => setChipSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black placeholder-gray-500"
                        />
                    </div>
                </div>
                <div className="form-group mb-0 flex-1">
                    <label htmlFor="status-filter" className="block text-gray-700 text-sm font-semibold mb-1">Filtrar por Estado:</label>
                    <select
                        id="status-filter"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full p-2 border border-gray-300 rounded-md bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                    >
                        <option value="">Todos</option>
                        <option value="CREADO">Creado (Disponible)</option>
                        <option value="ASIGNADO">Asignado</option>
                        <option value="EN_USO">En Uso</option>
                        <option value="BAJA">De Baja</option>
                    </select>
                </div>
            </div>
            
            <div id="packages-container" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-6 mt-6">
                {filteredPaquetes.length > 0 ? (
                    filteredPaquetes.map(pkg => renderPackageCard(pkg))
                ) : (
                    <p className="text-gray-600 col-span-full">No se encontraron paquetes con los criterios de búsqueda.</p>
                )}
            </div>

            {/* Modal de detalles - Styled to mimic paquetes.php */}
            {showModal && selectedPackage && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 text-black">
                    <div className="bg-white p-6 rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <h3 className="text-2xl font-bold mb-4 text-gray-800">Detalles del Paquete: <span className="text-indigo-600">{selectedPackage.nombre_paquete}</span></h3>
                        
                        <div className="text-gray-700 space-y-2">
                            <p><strong>Estado:</strong> <span className={`font-semibold ${getStatusColor(selectedPackage.estado)} px-2 py-0.5 rounded-full`}>{selectedPackage.estado}</span></p>
                            <p><strong>Fecha Creación:</strong> {selectedPackage.fecha_creacion ? new Date(selectedPackage.fecha_creacion).toLocaleString('es-CL') : 'N/A'}</p>
                            
                            {selectedPackage.estado === 'ASIGNADO' && (
                                <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded">
                                    <p className="font-semibold text-green-800 mb-2">Información de Asignación:</p>
                                    <p><strong>Asignado a:</strong> {selectedPackage.propietario_asignado || 'N/A'}</p>
                                    <p><strong>RUT Comercio:</strong> {selectedPackage.rut_comercio_asignado || 'N/A'}</p>
                                    <p><strong>Contacto Asignado:</strong> {selectedPackage.contacto_asignacion || 'N/A'}</p>
                                    <p><strong>Dirección Asignación:</strong> {selectedPackage.direccion_asignacion || 'N/A'}</p>
                                    <p><strong>Ejecutivo Digisales:</strong> {selectedPackage.ejecutivo_digisales || 'N/A'}</p>
                                    <p><strong>Fecha Asignación:</strong> {selectedPackage.fecha_asignacion ? new Date(selectedPackage.fecha_asignacion).toLocaleString('es-CL') : 'N/A'}</p>
                                </div>
                            )}

                            <div className="mt-4">
                                <p className="font-semibold">Chips en este paquete ({selectedPackage.chips ? selectedPackage.chips.length : 0}):</p>
                                <ul className="item-list max-h-40 overflow-y-auto border border-gray-200 rounded p-2 text-sm mt-2 bg-gray-50">
                                    {selectedPackage.chips && selectedPackage.chips.length > 0 ? (
                                        selectedPackage.chips.map((chip, index) => (
                                            <li key={index} className="flex justify-between items-center py-1">
                                                <span>{chip.serie}</span>
                                                <span className={`${getChipStatusColor(chip.estado_individual)} px-2 py-0.5 rounded-full text-xs`}>{chip.estado_individual}</span>
                                            </li>
                                        ))
                                    ) : (
                                        <li>No hay chips en este paquete.</li>
                                    )}
                                </ul>
                            </div>
                        </div>

                        <div className="flex justify-end mt-6 space-x-2">
                            <button
                                onClick={() => setShowModal(false)}
                                className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                            >
                                Cerrar
                            </button>
                            <button
                                onClick={() => downloadQRCode(selectedPackage.nombre_paquete)}
                                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded transition-colors"
                                title="Descargar Código QR del paquete"
                            >
                                Descargar QR
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de asignación - Styled to mimic paquetes.php */}
            {showAssignModal && selectedPackage && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 text-black">
                    <div className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
                        <h3 className="text-2xl font-bold mb-4 text-gray-800">Asignar Paquete: <span className="text-indigo-600">{selectedPackage.nombre_paquete}</span></h3>
                        
                        <form className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="col-span-1 md:col-span-2 text-gray-700 mb-2">
                                <p className="text-lg">Asignando paquete: <strong className="text-indigo-600">{selectedPackage.nombre_paquete}</strong></p>
                            </div>

                            <div className="form-group">
                                <label htmlFor="assign_region" className="block text-gray-700 text-sm font-semibold mb-1">Región Comercio:</label>
                                <select
                                    id="assign_region"
                                    name="region"
                                    value={assignFormData.region}
                                    onChange={handleAssignFormChange}
                                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    required
                                >
                                    <option value="">Seleccione una Región</option>
                                    {regiones.map(region => (
                                        <option key={region} value={region}>{region}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label htmlFor="assign_comuna" className="block text-gray-700 text-sm font-semibold mb-1">Comuna Comercio:</label>
                                <select
                                    id="assign_comuna"
                                    name="comuna"
                                    value={assignFormData.comuna}
                                    onChange={handleAssignFormChange}
                                    className="w-full p-2 border border-gray-300 rounded-md bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    disabled={!assignFormData.region}
                                >
                                    <option value="">Seleccione una Comuna</option>
                                    {comunas.map(comuna => (
                                        <option key={comuna} value={comuna}>{comuna}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group col-span-1 md:col-span-2 relative">
                                <label htmlFor="comercio_nombre_asignacion" className="block text-gray-700 text-sm font-semibold mb-1">Nombre Comercio:</label>
                                <input
                                    type="text"
                                    id="comercio_nombre_asignacion"
                                    name="ownerName"
                                    value={assignFormData.ownerName}
                                    onChange={handleAssignFormChange}
                                    placeholder="Buscar comercio por nombre/RUT"
                                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black placeholder-gray-500"
                                    required
                                />
                                {searchingComercios && (
                                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                                        <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-blue-500"></div>
                                    </div>
                                )}
                                {showSuggestions && comercioSuggestions.length > 0 && (
                                    <ul className="absolute z-10 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-48 overflow-y-auto mt-1">
                                        {comercioSuggestions.map(comercio => (
                                            <li
                                                key={comercio.id}
                                                onClick={() => selectComercio(comercio)}
                                                className="px-4 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0 text-black"
                                            >
                                                <div className="font-semibold">{comercio.nombre_comercio}</div>
                                                <div className="text-sm text-gray-600">{comercio.rut}</div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            <div className="form-group">
                                <label htmlFor="comercio_rut_asignacion" className="block text-gray-700 text-sm font-semibold mb-1">RUT Comercio:</label>
                                <input
                                    type="text"
                                    id="comercio_rut_asignacion"
                                    name="ownerRut"
                                    value={assignFormData.ownerRut}
                                    onChange={handleAssignFormChange}
                                    placeholder="RUT del comercio"
                                    className="w-full p-2 border border-gray-300 rounded-md bg-gray-100 text-black"
                                    readOnly
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="contacto_asignacion" className="block text-gray-700 text-sm font-semibold mb-1">Contacto (Teléfono):</label>
                                <input
                                    type="text"
                                    id="contacto_asignacion"
                                    name="contactPhone"
                                    value={assignFormData.contactPhone}
                                    onChange={handleAssignFormChange}
                                    placeholder="Contacto del comercio"
                                    className="w-full p-2 border border-gray-300 rounded-md bg-gray-100 text-black"
                                    readOnly
                                />
                            </div>
                            <div className="form-group col-span-1 md:col-span-2">
                                <label htmlFor="direccion_asignacion" className="block text-gray-700 text-sm font-semibold mb-1">Dirección:</label>
                                <input
                                    type="text"
                                    id="direccion_asignacion"
                                    name="address"
                                    value={assignFormData.address}
                                    onChange={handleAssignFormChange}
                                    placeholder="Dirección del comercio"
                                    className="w-full p-2 border border-gray-300 rounded-md bg-gray-100 text-black"
                                    readOnly
                                />
                            </div>
                            <div className="form-group col-span-1 md:col-span-2">
                                <label htmlFor="ejecutivo_digi" className="block text-gray-700 text-sm font-semibold mb-1">Ejecutivo Digi:</label>
                                <input
                                    type="text"
                                    id="ejecutivo_digi"
                                    name="executiveName"
                                    value={assignFormData.executiveName}
                                    onChange={handleAssignFormChange}
                                    placeholder="Nombre del ejecutivo"
                                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                    required
                                />
                            </div>
                            
                            <div className="col-span-1 md:col-span-2 flex justify-end space-x-2 mt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowAssignModal(false)}
                                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    onClick={(e) => { e.preventDefault(); assignPackage(); }}
                                    className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                                >
                                    Asignar Paquete
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

