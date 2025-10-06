// src/app/(app)/admin/permisos/page.js
'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit, ChevronLeft, ChevronRight, X, ChevronsLeft, ChevronsRight, Ban, CheckCircle } from 'lucide-react'; // Changed Trash2 to Ban and CheckCircle
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { useAuth } from '../../../context/AuthContext';

// TanStack Table imports
import {
    useReactTable,
    getCoreRowModel,
    getGroupedRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    flexRender,
} from '@tanstack/react-table';

const MODULE_CONFIG = {
    'ALL': { name: 'Todos los Módulos' },
    '': { name: '--- Seleccione Módulo ---', pages: { '': '--- Seleccione Página ---' } },
    'DASHBOARD': { name: 'Dashboard', pages: { '': '--- Seleccione Página ---', 'DASHBOARD': 'Página Principal' } },
    'CLIENTES': { name: 'Clientes', pages: { '': '--- Seleccione Página ---', 'CLIENTES': 'Gestión de Clientes', 'COMERCIOS': 'Comercios' } },
    'EDIFICIOS': { name: 'Edificios', pages: { '': '--- Seleccione Página ---', 'EDIFICIOS': 'Gestión de Edificios', 'TRABAJADORES': 'Trabajadores' } },
    'SERVICIOS': { name: 'Servicios', pages: { '': '--- Seleccione Página ---', 'PAQUETES': 'PaquetES', 'PLANES': 'Planes', 'ESCANER_CHIPS': 'Scanner', 'CHIPS': 'Chips' } },
    'ECOMMERCE': { name: 'E-commerce', pages: { '': '--- Seleccione Página ---', 'PRODUCTOS': 'Productos', 'COMPRAS': 'Compras' } },
    'ADMINISTRACION': {
        name: 'Administración',
        pages: {
            '': '--- Seleccione Página ---',
            'USUARIOS': 'Gestión de Usuarios',
            'CARGOS': 'Cargos',
            'PERMISOS': 'Permisos',
            'PERFILES_ACCESO': 'Perfiles de Acceso',
            'KAMS': 'KAMs',
            'EQUIPOS_CE': 'Equipos CE',
            'GRUPO_DIGI': 'Grupos DIGI',
            'USER_ANDES': 'Usuarios Andes',
            'COMUNAS': 'comunas',
            'CARGA_MASIVA': 'Carga Masiva'
        }
    }
};

const ACTION_CONFIG = {
    'ACCESS': 'Acceso',
    'CREATE': 'Crear',
    'EDIT': 'Modificar',
    'DELETE': 'Eliminar',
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
    const debouncedInputValue = useDebounce(inputValue, 500);
    const inputRef = useRef(null);
    const isInputFocusedRef = useRef(false);

    useEffect(() => {
        if ((columnFilterValue ?? '') !== (inputValue ?? '')) {
            setInputValue(columnFilterValue ?? '');
        }
    }, [columnFilterValue]);

    useEffect(() => {
        if ((columnFilterValue ?? '') !== (debouncedInputValue ?? '')) {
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
    }, [debouncedInputValue, column, columnFilterValue]);

    const columnHeader = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

    return (
        <div className="relative w-full mt-1">
            <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onFocus={() => { isInputFocusedRef.current = true; }}
                onBlur={() => { isInputFocusedRef.current = false; }}
                placeholder={`Buscar ${columnHeader}...`}
                className="w-full pr-7 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                onClick={e => e.stopPropagation()}
            />
            {inputValue && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setInputValue('');
                        column.setFilterValue('');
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


export default function PermisosPage() {
    const { hasPermission } = useAuth();
    const [permisos, setPermisos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        id: null,
        modulo: '',
        pagina: '',
        tipoPermiso: '', // Used only for edit mode
        nombre: '',
        descripcion: '',
        codigo: '',
        estado: true
    });
    const [selectedActions, setSelectedActions] = useState([]); // For create mode checkboxes
    const [actionDescriptions, setActionDescriptions] = useState({}); // For descriptions per action
    const [modalMode, setModalMode] = useState('create');
    const [moduleFilter, setModuleFilter] = useState('ALL');
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });

    useEffect(() => {
        fetchPermisos();
    }, []);

    useEffect(() => {
        if (isModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isModalOpen]);

    const fetchPermisos = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/admin/permisos');
            setPermisos(response.data);
        } catch (error) {
            console.error('Error al obtener permisos:', error);
            Swal.fire('Error', 'No se pudieron cargar los permisos.', 'error');
        } finally {
            setLoading(false);
        }
    };

    // This function is now primarily for generating previews in create mode
    const updateGeneratedFields = useCallback((currentModulo, currentPagina, currentActionType) => {
        const moduleName = MODULE_CONFIG[currentModulo]?.name;
        const pageName = MODULE_CONFIG[currentModulo]?.pages[currentPagina];
        const actionName = ACTION_CONFIG[currentActionType];

        let generatedNombre = '';
        let generatedCodigo = '';

        if (currentModulo && currentPagina && currentActionType) {
            generatedNombre = `${moduleName} - ${pageName} - ${actionName}`;
            generatedCodigo = `${currentModulo}_${currentPagina}_${currentActionType}`;
        } else if (currentModulo && currentPagina) {
            generatedNombre = `${moduleName} - ${pageName}`;
            generatedCodigo = `${currentModulo}_${currentPagina}`; // No trailing underscore if action is missing
        } else if (currentModulo) {
            generatedNombre = `${moduleName}`;
            generatedCodigo = `${currentModulo}`;
        }
        return { generatedNombre, generatedCodigo };
    }, []);

    const handleModalChange = (e) => {
        const { name, value, type, checked } = e.target;
        const newValue = type === 'checkbox' ? checked : value;

        if (name.startsWith('action_')) {
            const actionType = name.replace('action_', '');
            setSelectedActions(prev =>
                checked ? [...prev, actionType] : prev.filter(a => a !== actionType)
            );
            setActionDescriptions(prev => ({
                ...prev,
                [actionType]: checked ? (prev[actionType] || '') : '' // Clear description if unchecked
            }));
        } else if (name.startsWith('description_')) {
            const actionType = name.replace('description_', '');
            setActionDescriptions(prev => ({ ...prev, [actionType]: newValue }));
        } else {
            setFormData(prev => {
                const updatedForm = { ...prev, [name]: newValue };
                if (name === 'modulo') {
                    updatedForm.pagina = '';
                    // Reset selected actions and descriptions when module changes
                    setSelectedActions([]);
                    setActionDescriptions({});
                } else if (name === 'pagina') {
                    // Reset selected actions and descriptions when page changes
                    setSelectedActions([]);
                    setActionDescriptions({});
                }
                // For edit mode, update generated fields here
                if (modalMode === 'edit') {
                    const { generatedNombre, generatedCodigo } = updateGeneratedFields(updatedForm.modulo, updatedForm.pagina, updatedForm.tipoPermiso);
                    updatedForm.nombre = generatedNombre;
                    updatedForm.codigo = generatedCodigo;
                }
                return updatedForm;
            });
        }
    };

    // Modified to handle soft delete (deactivation)
    const handleToggleEstado = async (permiso) => {
        const nuevoEstado = !permiso.estado;
        const accion = nuevoEstado ? 'habilitar' : 'deshabilitar';
        const result = await Swal.fire({
            title: `¿Estás seguro de ${accion} este permiso?`,
            text: `Esta acción cambiará el estado del permiso a "${nuevoEstado ? 'Activo' : 'Inactivo'}".`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: nuevoEstado ? '#22c55e' : '#dc2626', // Green for enable, red for disable
            cancelButtonColor: '#6b7280',
            confirmButtonText: `Sí, ${accion}`,
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                // Send PUT request to update the state
                await axios.put(`/api/admin/permisos/${permiso.id}`, { ...permiso, estado: nuevoEstado });
                Swal.fire('¡Éxito!', `El permiso ha sido ${accion === 'habilitar' ? 'habilitado' : 'deshabilitado'} correctamente.`, 'success');
                fetchPermisos(); // Refresh data
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo cambiar el estado del permiso.', 'error');
            }
        }
    };

    const handleOpenModal = (mode, permiso = null) => {
        setModalMode(mode);
        if (mode === 'edit' && permiso) {
            // Nueva lógica para parsear el código de manera robusta
            const code = permiso.codigo;
            const lastUnderscoreIndex = code.lastIndexOf('_');
            const tipoPermiso = code.substring(lastUnderscoreIndex + 1);
            const remainingCode = code.substring(0, lastUnderscoreIndex);

            const firstUnderscoreIndex = remainingCode.indexOf('_');
            const modulo = remainingCode.substring(0, firstUnderscoreIndex);
            const pagina = remainingCode.substring(firstUnderscoreIndex + 1);

            const newFormData = {
                id: permiso.id,
                modulo: modulo || '',
                pagina: pagina || '',
                tipoPermiso: tipoPermiso || '',
                nombre: permiso.nombre,
                descripcion: permiso.descripcion,
                codigo: permiso.codigo,
                estado: permiso.estado
            };
            setFormData(newFormData);
            // Clear action-related states for edit mode
            setSelectedActions([]);
            setActionDescriptions({});
        } else { // Create mode
            setFormData({
                id: null,
                modulo: '',
                pagina: '',
                tipoPermiso: '', // Not used for creation with checkboxes
                nombre: '',
                descripcion: '',
                codigo: '',
                estado: true
            });
            setSelectedActions([]);
            setActionDescriptions({});
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (modalMode === 'create') {
                if (!formData.modulo || !formData.pagina) {
                    Swal.fire('Error', 'Por favor, seleccione Módulo y Página.', 'error');
                    return;
                }
                if (selectedActions.length === 0) {
                    Swal.fire('Error', 'Debe seleccionar al menos un tipo de permiso (acción).', 'error');
                    return;
                }

                Swal.fire({
                    title: 'Creando Permisos...',
                    html: 'Por favor, espere mientras se crean los permisos seleccionados.',
                    didOpen: () => { Swal.showLoading(); },
                    allowOutsideClick: false,
                });

                const permissionsToCreate = selectedActions.map(actionType => {
                    const { generatedNombre, generatedCodigo } = updateGeneratedFields(formData.modulo, formData.pagina, actionType);
                    return {
                        modulo: formData.modulo,
                        pagina: formData.pagina,
                        tipoPermiso: actionType,
                        nombre: generatedNombre,
                        descripcion: actionDescriptions[actionType] || '',
                        codigo: generatedCodigo,
                        estado: true
                    };
                });

                let allSuccess = true;
                for (const perm of permissionsToCreate) {
                    try {
                        await axios.post('/api/admin/permisos', perm);
                    } catch (error) {
                        allSuccess = false;
                        console.error(`Error al crear permiso ${perm.codigo}:`, error.response?.data || error.message);
                        Swal.update({
                            icon: 'error',
                            title: 'Error Parcial',
                            html: `Algunos permisos no se pudieron crear. Revise la consola para más detalles. Error en ${perm.codigo}: ${error.response?.data?.message || error.message}`,
                            showConfirmButton: true,
                            showCancelButton: false,
                            allowOutsideClick: true,
                            willClose: () => { Swal.hideLoading(); }
                        });
                        return; // Exit early on first error for simplicity, or collect all errors
                    }
                }

                if (allSuccess) {
                    Swal.fire('¡Éxito!', 'Permisos creados exitosamente.', 'success');
                }
                
            } else { // Edit mode
                const payload = { ...formData };
                if (!payload.modulo || !payload.pagina || !payload.tipoPermiso) {
                    Swal.fire('Error', 'Por favor, seleccione Módulo, Página y Tipo de Permiso.', 'error');
                    return;
                }
                await axios.put(`/api/admin/permisos/${payload.id}`, payload);
                Swal.fire('¡Éxito!', 'Permiso actualizado exitosamente.', 'success');
            }
            fetchPermisos();
            handleCloseModal();
        } catch (error) {
            console.error('Error al guardar permiso(s):', error.response?.data || error.message);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el permiso(s).', 'error');
        }
    };

    const filteredPermisos = useMemo(() => {
        if (moduleFilter === 'ALL' || moduleFilter === '') {
            return permisos;
        }
        return permisos.filter(permiso => permiso.codigo.startsWith(moduleFilter + '_'));
    }, [permisos, moduleFilter]);

    const columns = useMemo(() => [
        {
            accessorKey: 'nombre',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Nombre
                        {{
                            asc: ' 🔼',
                            desc: ' �',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí, si la columna lo permite */}
                </div>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'descripcion',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Descripción
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí, si la columna lo permite */}
                </div>
            ),
            size: 300,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'codigo',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Código
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí, si la columna lo permite */}
                </div>
            ),
            size: 250,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'estado',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Estado
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                </div>
            ),
            cell: info => (
                <div className="flex justify-center">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${info.getValue() ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {info.getValue() ? 'Activo' : 'Inactivo'}
                    </span>
                </div>
            ),
            filterFn: (row, columnId, filterValue) => {
                if (filterValue === 'Todos' || !filterValue) return true;
                return filterValue === 'Activo' ? row.original.estado : !row.original.estado;
            },
            size: 80,
            enableSorting: true,
            enableColumnFilter: true,
        },
        {
            id: 'acciones',
            header: 'Acciones',
            cell: ({ row }) => (
                <div className="flex justify-center space-x-2">
                    {hasPermission('ADMINISTRACION_PERMISOS_EDIT') && (
                        <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Permiso">
                            <Edit size={16} />
                        </button>
                    )}
                    {/* Botones Habilitar/Deshabilitar con validación de permiso */}
                    {hasPermission('ADMINISTRACION_PERMISOS_EDIT') && (
                        row.original.estado ? (
                            <button onClick={() => handleToggleEstado(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Deshabilitar Permiso">
                                <Ban size={16} />
                            </button>
                        ) : (
                            <button onClick={() => handleToggleEstado(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Habilitar Permiso">
                                <CheckCircle size={16} />
                            </button>
                        )
                    )}
                </div>
            ),
            enableSorting: false,
            enableColumnFilter: false,
            size: 100,
        },
    ], [handleOpenModal, handleToggleEstado, hasPermission]); // Changed handleDeletePermiso to handleToggleEstado

    const table = useReactTable({
        data: filteredPermisos,
        columns,
        state: {
            columnFilters,
            sorting,
            pagination,
        },
        onColumnFiltersChange: setColumnFilters,
        onSortingChange: setSorting,
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        getGroupedRowModel: getGroupedRowModel(),
    });

    // const currentPageOptions = useMemo(() => {
    //     const moduleConfig = MODULE_CONFIG[formData.modulo];
    //     return (moduleConfig && moduleConfig.pages) ? moduleConfig.pages : { '': '--- Seleccione Página ---' };
    // }, [formData.modulo]);


    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(101vh - 10rem)' }}> */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                    <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Gestión de Permisos</h1>
                    <div className="flex items-center gap-4 self-end md:self-center">
                        {hasPermission('ADMINISTRACION_PERMISOS_CREATE') && (
                            <button
                                onClick={() => handleOpenModal('create')}
                                className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300 whitespace-nowrap">
                                Añadir Permiso
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap gap-2 justify-center">
                    {Object.keys(MODULE_CONFIG).filter(key => key !== '').map(key => (
                        <button
                            key={key}
                            onClick={() => setModuleFilter(key)}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${moduleFilter === key ? 'bg-indigo-600 text-white shadow-md' : 'bg-gray-200 text-gray-800 hover:bg-gray-300'}`}
                        >
                            {MODULE_CONFIG[key].name}
                        </button>
                    ))}
                </div>

                <div className="flex-grow overflow-x-auto bg-white rounded-xl shadow-md mt-2"style={{ height: 'calc(90vh - 10rem)' }}>
                    <table className="min-w-full divide-y divide-gray-200 table-fixed" style={{ width: table.getTotalSize() }}>
                        <thead className="bg-gray-100">
                            {table.getHeaderGroups().map(headerGroup => (
                                <tr key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <th key={header.id} colSpan={header.colSpan} className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase" style={{ width: header.getSize() }}>
                                            {header.isPlaceholder ? null : (
                                                <div className="flex flex-col">
                                                    <div onClick={header.column.getToggleSortingHandler()} className={header.column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                                                        {flexRender(header.column.columnDef.header, header.getContext())}
                                                        {{ asc: '🔼', desc: '🔽' }[header.column.getIsSorted() ?? null]}
                                                    </div>
                                                    {header.column.getCanFilter() && (
                                                        header.id === 'estado' ? (
                                                            <select
                                                                onChange={e => header.column.setFilterValue(e.target.value || undefined)}
                                                                value={(header.column.getFilterValue() ?? 'Todos')}
                                                                className="w-full mt-1 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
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
                                                </div>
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
                                        No se encontraron permisos.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                 <div className="flex flex-col sm:flex-row justify-between items-center mt-4">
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
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-md w-full relative">
                            <button onClick={handleCloseModal} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                            <h2 className="text-3xl font-bold mb-8 text-gray-900 text-center">
                                {modalMode === 'create' ? 'Añadir Nuevo Permiso' : 'Editar Permiso'}
                            </h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label htmlFor="modulo" className="block text-sm font-medium text-gray-900">Módulo</label>
                                    <select
                                        id="modulo" name="modulo" value={formData.modulo} onChange={handleModalChange} required
                                        className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900"
                                    >
                                        <option value="">--- Seleccione Módulo ---</option>
                                        {Object.keys(MODULE_CONFIG).filter(key => key !== 'ALL' && key !== '').map(key => (
                                            <option key={key} value={key}>
                                                {MODULE_CONFIG[key].name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="pagina" className="block text-sm font-medium text-gray-900">Página/Funcionalidad</label>
                                    <select
                                        id="pagina" name="pagina" value={formData.pagina} onChange={handleModalChange} required
                                        disabled={!formData.modulo || !MODULE_CONFIG[formData.modulo]}
                                        className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 disabled:bg-gray-100"
                                    >
                                        <option value="">--- Seleccione Página ---</option>
                                        {formData.modulo && MODULE_CONFIG[formData.modulo] && (
                                            Object.keys(MODULE_CONFIG[formData.modulo].pages).filter(key => key !== '').map(key => (
                                                <option key={key} value={key}>
                                                    {MODULE_CONFIG[formData.modulo].pages[key]}
                                                </option>
                                            ))
                                        )}
                                    </select>
                                </div>

                                {modalMode === 'create' ? (
                                    <div className="space-y-4">
                                        <label className="block text-sm font-medium text-gray-900">Acciones</label>
                                        {Object.keys(ACTION_CONFIG).map(actionType => (
                                            <div key={actionType} className="flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-3 p-2 border border-gray-200 rounded-md bg-gray-50">
                                                <div className="flex items-center">
                                                    <input
                                                        type="checkbox"
                                                        id={`action_${actionType}`}
                                                        name={`action_${actionType}`}
                                                        checked={selectedActions.includes(actionType)}
                                                        onChange={handleModalChange}
                                                        disabled={!formData.modulo || !formData.pagina}
                                                        className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    />
                                                    <label htmlFor={`action_${actionType}`} className="ml-2 text-sm font-medium text-gray-900 cursor-pointer flex-shrink-0">
                                                        {ACTION_CONFIG[actionType]}
                                                    </label>
                                                </div>
                                                {selectedActions.includes(actionType) && (
                                                    <textarea
                                                        name={`description_${actionType}`}
                                                        value={actionDescriptions[actionType] || ''}
                                                        onChange={handleModalChange}
                                                        rows="1" // Ajustado a 1 fila para un look más compacto
                                                        placeholder={`Descripción para ${ACTION_CONFIG[actionType]}`}
                                                        className="flex-grow mt-1 sm:mt-0 block w-full px-3 py-1 border border-gray-300 rounded-md shadow-sm text-gray-900 text-sm"
                                                        style={{ minHeight: '38px' }} // Altura mínima para textarea de 1 fila
                                                    ></textarea>
                                                )}
                                            </div>
                                        ))}
                                        <div>
                                            <label htmlFor="nombre_preview" className="block text-sm font-medium text-gray-900">Nombre(s) de Permiso(s) (Generado)</label>
                                            <input
                                                type="text"
                                                id="nombre_preview"
                                                value={selectedActions.length > 0 ? selectedActions.map(actionType => {
                                                    const { generatedNombre } = updateGeneratedFields(formData.modulo, formData.pagina, actionType);
                                                    return generatedNombre;
                                                }).join('; ') : 'Seleccione acciones para generar nombres'}
                                                readOnly
                                                className="mt-1 block w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-md text-gray-700"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="codigo_preview" className="block text-sm font-medium text-gray-900">Código(s) (Generado)</label>
                                            <input
                                                type="text"
                                                id="codigo_preview"
                                                value={selectedActions.length > 0 ? selectedActions.map(actionType => {
                                                    const { generatedCodigo } = updateGeneratedFields(formData.modulo, formData.pagina, actionType);
                                                    return generatedCodigo;
                                                }).join('; ') : 'Seleccione acciones para generar códigos'}
                                                readOnly
                                                className="mt-1 block w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-md text-gray-700"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    // Existing edit mode fields
                                    <>
                                        <div>
                                            <label htmlFor="tipoPermiso" className="block text-sm font-medium text-gray-900">Tipo de Permiso</label>
                                            <select
                                                id="tipoPermiso" name="tipoPermiso" value={formData.tipoPermiso} onChange={handleModalChange} required
                                                disabled={!formData.modulo || !formData.pagina}
                                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 disabled:bg-gray-100"
                                            >
                                                <option value="">--- Seleccione Tipo ---</option>
                                                {Object.keys(ACTION_CONFIG).map(key => (
                                                    <option key={key} value={key}>
                                                        {ACTION_CONFIG[key]}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="nombre" className="block text-sm font-medium text-gray-900">Nombre (Generado)</label>
                                            <input type="text" id="nombre" name="nombre" value={formData.nombre} readOnly className="mt-1 block w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-md text-gray-700" />
                                        </div>
                                        <div>
                                            <label htmlFor="codigo" className="block text-sm font-medium text-gray-900">Código (Generado)</label>
                                            <input type="text" id="codigo" name="codigo" value={formData.codigo} readOnly className="mt-1 block w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-md text-gray-700" />
                                        </div>
                                        <div>
                                            <label htmlFor="descripcion" className="block text-sm font-medium text-gray-900">Descripción</label>
                                            <textarea id="descripcion" name="descripcion" value={formData.descripcion} onChange={handleModalChange} rows="3" className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"></textarea>
                                        </div>
                                    </>
                                )}

                                <div>
                                    <label className="flex items-center">
                                        <input
                                            type="checkbox" name="estado" checked={formData.estado} onChange={handleModalChange} id="estado"
                                            className="h-4 w-4 text-indigo-600 border-gray-300 rounded"
                                        />
                                        <span className="ml-2 text-sm font-medium text-gray-900">Permiso Activo</span>
                                    </label>
                                </div>
                                <div className="flex justify-end space-x-3 pt-4">
                                    <button
                                        type="button"
                                        onClick={handleCloseModal}
                                        className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300 transition duration-300"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition duration-300"
                                    >
                                        {modalMode === 'create' ? 'Guardar Permisos' : 'Actualizar Permiso'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            {/* </div> */}
        </AuthGuard>
    );
}
