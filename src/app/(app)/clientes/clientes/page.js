// src/app/(app)/clientes/clientes/page.js

'use client';

import React, { useState, useEffect, useMemo,  useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit,  Upload, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CircleSlash2, CheckCircle2 } from 'lucide-react';
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { formatRut, validateRut } from '../../../../../lib/rutUtils';
import { useAuth } from '../../../context/AuthContext';
import Papa from 'papaparse';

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
    id: null, rut: '', nombre: '', telefono_contacto: '', email_contacto: '',
    nacimiento: '', sexo: '', region: '', comuna: '', direccion: '', 
    numero_casa: '', depto_oficina_letra: '', estado: true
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
    const columnFilterValue = column.getFilterValue();
    const [inputValue, setInputValue] = useState(columnFilterValue ?? '');
    const inputRef = useRef(null);
    const isInputFocusedRef = useRef(false);

    // Effect to update internal input state when column filter changes externally
    useEffect(() => {
        if (!isInputFocusedRef.current) { // Only update if input is not currently focused by user
            setInputValue(columnFilterValue ?? '');
        }
    }, [columnFilterValue]);

    // Effect to apply filter after debounce
    const debouncedInputValue = useDebounce(inputValue, 500);

    useEffect(() => {
        // Only update the column filter if the debounced value is different
        // from the current column filter value to prevent unnecessary re-renders
        // and potential infinite loops if a column filter is set externally.
        if ((columnFilterValue ?? '') !== (debouncedInputValue ?? '')) {
            column.setFilterValue(debouncedInputValue);
        }
        // No need for focus management here as it complicates things.
        // The input maintains focus naturally if the user is typing.
    }, [debouncedInputValue, column, columnFilterValue]);


    //const columnHeader = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

    return (
        <div className="relative w-full">
            <input
                ref={inputRef}
                type="text"
                value={inputValue} // Controlled component
                onChange={e => {
                    setInputValue(e.target.value);
                }}
                onFocus={() => { isInputFocusedRef.current = true; }}
                onBlur={() => { isInputFocusedRef.current = false; }}
                placeholder={`Buscar...`}
                className="w-full pr-7 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                onClick={e => e.stopPropagation()}
            />
            {inputValue && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setInputValue(''); // Clear internal state immediately
                        column.setFilterValue(''); // Clear column filter immediately
                        // Focus on the input after clearing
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


export default function ClientesPage() {
    const { hasPermission } = useAuth();
    const [clientes, setClientes] = useState([]);
    const [regionesComunas, setRegionesComunas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [uploadFile, setUploadFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [uploadStatusMessage, setUploadStatusMessage] = useState('');
    const [formData, setFormData] = useState(initialFormData);
    const [formMode, setFormMode] = useState('create');
    // Removed statusFilter state as it's now handled by TanStack Table's column filter

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [globalFilter, setGlobalFilter] = useState(''); // Para la barra de búsqueda global
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });

    useEffect(() => {
        fetchInitialData();
    }, []);

    useEffect(() => {
        if (isModalOpen || isBulkModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isModalOpen, isBulkModalOpen]);

    const fetchInitialData = async () => {
        setLoading(true);
        try {
            const [clientesRes, regionesRes] = await Promise.all([
                axios.get('/api/clientes/clientes/'),
                axios.get('/api/admin_clientes/regiones-comunas')
            ]);
            
            // ✅ CORRECCIÓN: Mantenemos el formato original de regiones y comunas de la BD
            const sanitizedRegionesComunas = regionesRes.data.map(item => ({
                region: item.region?.trim() || '',
                comuna: item.comuna?.trim() || ''
            }));
            
            setRegionesComunas(sanitizedRegionesComunas);
            setClientes(clientesRes.data);
        } catch (error) {
            console.error('Error al cargar los datos iniciales:', error.response?.data?.message || error.message);
            Swal.fire('Error', 'No se pudieron cargar los datos iniciales.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const uniqueRegions = useMemo(() => {
        if (!Array.isArray(regionesComunas) || regionesComunas.length === 0) {
            return [];
        }
        const regionSet = new Set(regionesComunas.map(rc => rc.region));
        return Array.from(regionSet).sort();
    }, [regionesComunas]);

    const availableComunas = useMemo(() => {
        if (!formData.region || !Array.isArray(regionesComunas)) {
            return [];
        }
        return regionesComunas.filter(rc => rc.region === formData.region).map(rc => rc.comuna).sort();
    }, [formData.region, regionesComunas]);

    const handleOpenModal = (mode, cliente = null) => {
        setFormMode(mode);
        if (mode === 'edit' && cliente) {
            setFormData({
                ...cliente,
                nacimiento: cliente.nacimiento ? cliente.nacimiento.split('T')[0] : '',
                // ✅ CORRECCIÓN: Aseguramos que los valores sean cadenas vacías en lugar de null
                region: cliente.region || '', 
                comuna: cliente.comuna || '',
                numero_casa: cliente.numero_casa || '',
                depto_oficina_letra: cliente.depto_oficina_letra || ''
            });
        } else {
            setFormData(initialFormData);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = type === 'checkbox' ? checked : value;

        // ✅ CORRECCIÓN: Solo el nombre debe convertirse a mayúsculas
        if (name === 'rut') {
            finalValue = formatRut(value);
        } else if (name === 'nombre') {
            finalValue = value.toUpperCase();
        } else if (name === 'sexo') {
            // ✅ CORRECCIÓN: Convertir sexo a minúsculas para evitar problemas de varchar
            finalValue = value.toLowerCase();
        }

        const newFormData = { ...formData, [name]: finalValue };

        if (name === "region") {
            newFormData.comuna = ''; // Resetea la comuna si cambia la región
        }
        setFormData(newFormData);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        let dataToSubmit = { ...formData };
        const isRutValid = validateRut(dataToSubmit.rut);
        if (!isRutValid && dataToSubmit.estado) {
            const result = await Swal.fire({
                title: 'RUT Inválido',
                text: "El RUT es incorrecto. ¿Deseas guardarlo de todos modos como Inactivo?",
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#3085d6',
                cancelButtonColor: '#6e7881',
                confirmButtonText: 'Sí, guardar como Inactivo',
                cancelButtonText: 'No, corregir'
            });
            if (result.isConfirmed) {
                dataToSubmit.estado = false;
            } else {
                return;
            }
        }
        try {
            if (formMode === 'create') {
                await axios.post('/api/clientes/clientes/', dataToSubmit);
                Swal.fire('¡Éxito!', 'Cliente creado.', 'success');
            } else {
                await axios.put(`/api/clientes/clientes/${dataToSubmit.id}`, dataToSubmit);
                Swal.fire('¡Éxito!', 'Cliente actualizado.', 'success');
            }
            fetchInitialData();
            handleCloseModal();
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el cliente.', 'error');
        }
    };

    const handleDisable = async (cliente) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: "Esta acción cambiará el estado del cliente a 'Inactivo'.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, deshabilitar',
            cancelButtonText: 'Cancelar'
        });
        if (result.isConfirmed) {
            try {
                await axios.put(`/api/clientes/clientes/${cliente.id}`, { ...cliente, estado: false });
                Swal.fire('¡Deshabilitado!', 'El cliente ha sido deshabilitado.', 'success');
                fetchInitialData();
            }
            catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo deshabilitar el cliente.', 'error');
            }
        }
    };

    const handleEnable = async (cliente) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: "Esta acción cambiará el estado del cliente a 'Activo'.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Sí, habilitar',
            cancelButtonText: 'Cancelar'
        });
        if (result.isConfirmed) {
            try {
                await axios.put(`/api/clientes/clientes/${cliente.id}`, { ...cliente, estado: true });
                Swal.fire('¡Habilitado!', 'El cliente ha sido habilitado.', 'success');
                fetchInitialData();
            }
            catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo habilitar el cliente.', 'error');
            }
        }
    };

    const handleFileChange = (event) => {
        setUploadFile(event.target.files[0]);
    };

    // FUNCIÓN DE CARGA MASIVA COMPLETA Y CORREGIDA
    const handleBulkUpload = () => {
        if (!uploadFile) {
            return Swal.fire('Error', 'Por favor, selecciona un archivo CSV.', 'error');
        }

        setIsUploading(true);
        setProgress(0);
        setUploadStatusMessage('Leyendo y analizando el archivo...');

        Papa.parse(uploadFile, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                setUploadStatusMessage(`Procesando ${results.data.length} registros...`);

                let progressInterval = setInterval(() => {
                    setProgress(prev => Math.min(prev + 1, 95));
                }, 200);

                axios.post('/api/clientes/clientes/bulk-upload', { clients: results.data })
                    .then(response => {
                        clearInterval(progressInterval);
                        setProgress(100);
                        setUploadStatusMessage('¡Proceso finalizado!');

                        Swal.fire('Carga Completa', response.data.message, 'success')
                            .then(() => {
                                setIsBulkModalOpen(false);
                                setUploadFile(null);
                                setIsUploading(false);
                                fetchInitialData();
                            });
                    })
                    .catch(error => {
                        clearInterval(progressInterval);
                        Swal.fire('Error en la Carga', error.response?.data?.message || 'No se pudieron procesar los datos.', 'error');
                        setIsUploading(false);
                    });
            },
            error: (err) => {
                setIsUploading(false);
                console.error("Error al parsear el CSV:", err);
                Swal.fire('Error de Lectura', 'No se pudo leer el archivo CSV.', 'error');
            }
        });
    };

    // Definición de columnas para TanStack Table
    const columns = useMemo(() => [
        {
            accessorKey: 'rut',
            header: 'RUT',
            cell: info => (
                <p className="font-medium text-gray-900">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'nombre',
            header: 'Nombre',
            cell: info => (
                <p className="text-sm text-gray-900">{info.getValue()}</p>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'email_contacto',
            header: 'Email',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 180,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'telefono_contacto',
            header: 'Teléfono',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'region',
            header: 'Región',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'comuna',
            header: 'Comuna',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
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
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: (row, columnId, filterValue) => {
                if (filterValue === 'Todos') return true;
                const statusText = row.original.estado ? 'Activo' : 'Inactivo';
                return statusText === filterValue;
            },
        },
        {
            id: 'acciones',
            header: 'Acciones',
            cell: ({ row }) => (
                <div className="flex justify-center space-x-2">
                    {/* Botón Editar con validación de permiso */}
                    {hasPermission('CLIENTES_CLIENTES_EDIT') && (
                        <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Cliente">
                            <Edit size={16} />
                        </button>
                    )}
                    {/* Botón Deshabilitar (solo si está activo) */}
                    {Boolean(row.original.estado) === true && hasPermission('CLIENTES_CLIENTES_EDIT') && (
                        <button onClick={() => handleDisable(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Deshabilitar Cliente">
                            <CircleSlash2 size={16} />
                        </button>
                    )}
                    {/* Botón Habilitar (solo si está inactivo) */}
                    {Boolean(row.original.estado) === false && hasPermission('CLIENTES_CLIENTES_EDIT') && (
                        <button onClick={() => handleEnable(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Habilitar Cliente">
                            <CheckCircle2 size={16} />
                        </button>
                    )}
                </div>
            ),
            size: 100,
            enableSorting: false,
            enableColumnFilter: false,
        },
    ], [handleOpenModal, handleDisable, handleEnable, hasPermission]);

    const table = useReactTable({
        data: clientes,
        columns,
        state: {
            columnFilters,
            sorting,
            globalFilter,
            pagination,
        },
        onColumnFiltersChange: setColumnFilters,
        onSortingChange: setSorting,
        onGlobalFilterChange: setGlobalFilter,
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
            {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(105vh - 10rem)' }}> */}
               {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(105vh - 10rem)' }}> */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4" >
                    <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center ">Clientes</h1>
                    {/* Removed the status filter buttons as the status filter is now handled by the table column filter */}
                    <div className="flex space-x-3 self-end md:self-center">
                        <input
                            type="text"
                            placeholder="Buscar en todos los campos..."
                            value={globalFilter ?? ''}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                        />
                        {/* Botón Carga Masiva con validación de permiso */}
                        {hasPermission('CLIENTES_CLIENTES_CREATE') && (
                            <button onClick={() => setIsBulkModalOpen(true)} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300 flex items-center">
                                <Upload size={18} className="mr-2" /> Carga Masiva
                            </button>
                        )}
                        {/* Botón Añadir Cliente con validación de permiso */}
                        {hasPermission('CLIENTES_CLIENTES_CREATE') && (
                            <button onClick={() => handleOpenModal('create')} className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300">
                                Añadir Cliente
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-grow overflow-x-auto bg-white rounded-xl shadow-md mt-2" style={{ height: 'calc(90vh - 10rem)' }}>
                    <table className="min-w-full divide-y divide-gray-200 table-fixed" style={{ width: table.getTotalSize() }}>
                        <thead className="bg-gray-100">
                            {table.getHeaderGroups().map(headerGroup => (
                                <tr key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <th key={header.id} colSpan={header.colSpan} className="px-5  text-center text-xs font-bold text-gray-900 uppercase" style={{ width: header.getSize() }}>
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
                                                header.id === 'estado' ? (
                                                    <select
                                                        onChange={e => header.column.setFilterValue(e.target.value || undefined)}
                                                        value={(header.column.getFilterValue() ?? 'Todos')}
                                                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                                                        onClick={e => e.stopPropagation()}
                                                    >
                                                        <option value="Todos">Todos</option>
                                                        <option value="Activo">Activo</option>
                                                        <option value="Inactivo">Inactivo</option>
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
                                        No se encontraron clientes.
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

                {isBulkModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-lg w-full relative">
                            <button onClick={() => setIsBulkModalOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
                            <h2 className="text-3xl font-bold mb-4 text-gray-900 text-center">Carga Masiva de Clientes</h2>
                            <p className="text-sm text-gray-600 mb-6">Sube un archivo en formato CSV. El sistema omitirá los RUTs que ya existan.</p>
                            <div className="mb-6">
                                <label htmlFor="file-upload" className="block text-sm font-medium text-gray-900 mb-2">Seleccionar Archivo (.csv)</label>
                                <input type="file" id="file-upload" accept=".csv" onChange={handleFileChange} disabled={isUploading} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 disabled:opacity-50" />
                            </div>
                            {isUploading && (
                                <div className="w-full mt-4">
                                    <p className="text-sm text-center text-gray-700 mb-2">{uploadStatusMessage}</p>
                                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                                        <div className="bg-indigo-600 h-2.5 rounded-full transition-all duration-300 ease-linear" style={{ width: `${progress}%` }}></div>
                                    </div>
                                </div>
                            )}
                            <div className="flex justify-end space-x-3 pt-6 border-t mt-6">
                                <button type="button" onClick={() => setIsBulkModalOpen(false)} disabled={isUploading} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300 disabled:opacity-50">Cancelar</button>
                                <button type="button" onClick={handleBulkUpload} disabled={!uploadFile || isUploading} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:bg-gray-400">{isUploading ? 'Procesando...' : 'Subir y Procesar'}</button>
                            </div>
                        </div>
                    </div>
                )}

                {isModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto relative">
                            <button onClick={handleCloseModal} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
                            <h2 className="text-3xl font-bold mb-6 text-gray-900 text-center">{formMode === 'create' ? 'Añadir Cliente' : 'Editar Cliente'}</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="rut" className="block text-sm font-medium text-gray-900">RUT</label>
                                        <input type="text" id="rut" name="rut" value={formData.rut} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
                                    </div>
                                    <div>
                                        <label htmlFor="nombre" className="block text-sm font-medium text-gray-900">Nombre Completo</label>
                                        <input type="text" id="nombre" name="nombre" value={formData.nombre} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
                                    </div>
                                    <div>
                                        <label htmlFor="telefono_contacto" className="block text-sm font-medium text-gray-900">Teléfono</label>
                                        <input type="text" id="telefono_contacto" name="telefono_contacto" value={formData.telefono_contacto} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
                                    </div>
                                    <div>
                                        <label htmlFor="email_contacto" className="block text-sm font-medium text-gray-900">Email</label>
                                        <input type="email" id="email_contacto" name="email_contacto" value={formData.email_contacto} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
                                    </div>
                                    <div>
                                        <label htmlFor="nacimiento" className="block text-sm font-medium text-gray-900">Fecha de Nacimiento</label>
                                        <input type="date" id="nacimiento" name="nacimiento" value={formData.nacimiento} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
                                    </div>
                                    <div>
                                        <label htmlFor="sexo" className="block text-sm font-medium text-gray-900">Sexo</label>
                                        <select id="sexo" name="sexo" value={formData.sexo} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md">
                                            <option value="">Seleccionar...</option>
                                            <option value="masculino">Masculino</option>
                                            <option value="femenino">Femenino</option>
                                            <option value="prefiero no decir">Prefiero no decir</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor="region" className="block text-sm font-medium text-gray-900">Región</label>
                                        <select id="region" name="region" value={formData.region} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md">
                                            <option value="">Seleccionar Región...</option>
                                            {uniqueRegions.map(region => <option key={region} value={region}>{region}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor="comuna" className="block text-sm font-medium text-gray-900">Comuna</label>
                                        <select id="comuna" name="comuna" value={formData.comuna} onChange={handleChange} disabled={!formData.region} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md disabled:bg-gray-200">
                                            <option value="">Seleccionar Comuna...</option>
                                            {availableComunas.map(comuna => <option key={comuna} value={comuna}>{comuna}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="direccion" className="block text-sm font-medium text-gray-900">Dirección</label>
                                    <input type="text" id="direccion" name="direccion" value={formData.direccion} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="numero_casa" className="block text-sm font-medium text-gray-900">Número de Casa/Edificio *</label>
                                        <input type="text" id="numero_casa" name="numero_casa" value={formData.numero_casa} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
                                    </div>
                                    <div>
                                        <label htmlFor="depto_oficina_letra" className="block text-sm font-medium text-gray-900">DEPTO/OFICINA/LETRA O CASA INTERNA</label>
                                        <input type="text" id="depto_oficina_letra" name="depto_oficina_letra" value={formData.depto_oficina_letra} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md" />
                                    </div>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-4 w-4 text-indigo-600 rounded" />
                                    <label htmlFor="estado" className="ml-2 block text-sm font-medium text-gray-900">Activo</label>
                                </div>
                                <div className="flex justify-end space-x-3 pt-4">
                                    <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancelar</button>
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