// src/app/(app)/admin/perfiles-acceso/page.js
'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Settings, Edit, ChevronLeft, ChevronRight, X, ChevronsLeft, ChevronsRight, Search, ChevronUp, ChevronDown, Ban, CheckCircle } from 'lucide-react'; // Changed Trash2 to Ban and CheckCircle
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { useAuth } from '../../../context/AuthContext'; // Import useAuth

// TanStack Table imports
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    flexRender,
} from '@tanstack/react-table';

// Objeto de configuración centralizado y estandarizado
const MODULE_CONFIG = {
    'ALL': { name: 'Todos los Módulos' },
    '': { name: '--- Seleccione Módulo ---', pages: { '': '--- Seleccione Página ---' } },
    'DASHBOARD': { name: 'Dashboard', pages: { '': '--- Seleccione Página ---', 'DASHBOARD': 'Página Principal' } },
    'CLIENTES': { name: 'Clientes', pages: { '': '--- Seleccione Página ---', 'CLIENTES': 'Gestión de Clientes', 'COMERCIOS': 'Comercios' } },
    'EDIFICIOS': { name: 'Edificios', pages: { '': '--- Seleccione Página ---', 'EDIFICIOS': 'Gestión de Edificios', 'TRABAJADORES': 'Trabajadores' } },
    'SERVICIOS': { name: 'Servicios', pages: { '': '--- Seleccione Página ---', 'PAQUETES': 'Paquetes', 'PLANES': 'Planes', 'ESCANER_CHIPS': 'Scanner', 'CHIPS': 'Chips' } },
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
            'REGIONES_COMUNAS': 'Regiones y Comunas'
        }
    }
};

// Configuración de tipos de permiso (acciones)
// const ACTION_CONFIG = {
//     '': '--- Seleccione Tipo ---',
//     'ACCESS': 'Acceso',
//     'CREATE': 'Crear',
//     'EDIT': 'Modificar',
//     'DELETE': 'Eliminar',
// };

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
                className="w-full pr-7 px-2 py-1 text-sm border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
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


export default function PerfilesAccesoPage() {
    const { hasPermission } = useAuth(); // Use the hasPermission hook
    const [perfilesAcceso, setPerfilesAcceso] = useState([]);
    const [allPermissions, setAllPermissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isPermissionsModalOpen, setIsPermissionsModalOpen] = useState(false);
    const [formData, setFormData] = useState({ id: null, nombre: '', descripcion: '', estado: true });
    const [formMode, setFormMode] = useState('create');
    const [selectedPerfilAcceso, setSelectedPerfilAcceso] = useState(null);
    const [assignedPermissions, setAssignedPermissions] = useState(new Set());
    const [permissionsLoading, setPermissionsLoading] = useState(false);
    const [expandedModules, setExpandedModules] = useState({});

    // Mejoras para el modal de permisos
    const [searchTerm, setSearchTerm] = useState('');
    const debouncedSearchTerm = useDebounce(searchTerm, 300);

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });

    useEffect(() => {
        fetchData();
    }, []);

    // Effect to handle body scroll lock when modal is open
    useEffect(() => {
        if (isModalOpen || isPermissionsModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isModalOpen, isPermissionsModalOpen]);


    const fetchData = async () => {
        setLoading(true);
        try {
            const [profilesRes, permissionsRes] = await Promise.all([
                axios.get('/api/admin/perfiles-acceso'),
                axios.get('/api/admin/permisos')
            ]);
            setPerfilesAcceso(profilesRes.data);
            setAllPermissions(permissionsRes.data.filter(p => p.estado));
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', 'No se pudieron cargar los datos iniciales.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const groupedPermissions = useMemo(() => {
        const filteredPermissions = allPermissions.filter(p =>
            p.nombre.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
            p.descripcion.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
            (MODULE_CONFIG[p.modulo]?.name.toLowerCase() || '').includes(debouncedSearchTerm.toLowerCase()) ||
            (MODULE_CONFIG[p.modulo]?.pages[p.pagina]?.toLowerCase() || '').includes(debouncedSearchTerm.toLowerCase())
        );

        return filteredPermissions.reduce((acc, permission) => {
            const moduleKey = permission.modulo;
            const pageKey = permission.pagina;
            const moduleDisplayName = MODULE_CONFIG[moduleKey]?.name || 'Módulo Desconocido';
            const pageDisplayName = MODULE_CONFIG[moduleKey]?.pages[pageKey] || 'Página Desconocida';
            
            if (!acc[moduleDisplayName]) {
                acc[moduleDisplayName] = {};
            }
            if (!acc[moduleDisplayName][pageDisplayName]) {
                acc[moduleDisplayName][pageDisplayName] = [];
            }
            acc[moduleDisplayName][pageDisplayName].push(permission);
            return acc;
        }, {});
    }, [allPermissions, debouncedSearchTerm]);
    
    const handleOpenPermissionsModal = async (perfil) => {
        setSelectedPerfilAcceso(perfil);
        setIsPermissionsModalOpen(true);
        setPermissionsLoading(true);
        try {
            const assignedPermsRes = await axios.get(`/api/admin/perfiles-acceso/${perfil.id}/permisos`);
            setAssignedPermissions(new Set(assignedPermsRes.data));
            // Expande todos los módulos al abrir el modal para la búsqueda inicial
            const initialExpandedState = Object.keys(groupedPermissions).reduce((acc, moduleName) => {
                acc[moduleName] = true;
                return acc;
            }, {});
            setExpandedModules(initialExpandedState);
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', 'No se pudieron cargar los permisos de este perfil.', 'error');
        } finally {
            setPermissionsLoading(false);
        }
    };

    const handlePermissionChange = (permisoId, isChecked) => {
        setAssignedPermissions(prev => {
            const newSet = new Set(prev);
            if (isChecked) newSet.add(permisoId);
            else newSet.delete(permisoId);
            return newSet;
        });
    };

    const handleSelectAllPage = (permissionsInPage, isChecked) => {
        setAssignedPermissions(prev => {
            const newSet = new Set(prev);
            permissionsInPage.forEach(p => {
                if (isChecked) newSet.add(p.id);
                else newSet.delete(p.id);
            });
            return newSet;
        });
    };
    
    const handleToggleModule = (moduleName) => {
        setExpandedModules(prev => ({
            ...prev,
            [moduleName]: !prev[moduleName]
        }));
    };

    const handleSavePermissions = async () => {
        if (!selectedPerfilAcceso) return;
        try {
            // Updated endpoint to the new specific permissions API
            await axios.put(`/api/admin/perfiles-acceso/${selectedPerfilAcceso.id}/permisos`, {
                permissionIds: Array.from(assignedPermissions)
            });
            Swal.fire('¡Éxito!', 'Permisos actualizados.', 'success');
            fetchData();
            handleClosePermissionsModal();
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al actualizar permisos.', 'error');
        }
    };

    const handleOpenModal = (mode, perfil = null) => {
        setFormMode(mode);
        if (mode === 'edit' && perfil) {
            setFormData({ id: perfil.id, nombre: perfil.nombre, descripcion: perfil.descripcion || '', estado: perfil.estado });
        } else {
            setFormData({ id: null, nombre: '', descripcion: '', estado: true });
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);
    const handleClosePermissionsModal = () => {
        setIsPermissionsModalOpen(false);
        setSearchTerm('');
        setExpandedModules({});
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (formMode === 'create') {
                await axios.post('/api/admin/perfiles-acceso', formData);
                Swal.fire('¡Éxito!', 'Perfil creado.', 'success');
            } else {
                await axios.put(`/api/admin/perfiles-acceso/${formData.id}`, formData);
                Swal.fire('¡Éxito!', 'Perfil actualizado.', 'success');
            }
            fetchData();
            handleCloseModal();
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar.', 'error');
        }
    };

    // New function to toggle perfil estado (replaces direct delete)
    const handleToggleEstado = async (perfil) => {
        const nuevoEstado = !perfil.estado;
        const accion = nuevoEstado ? 'habilitar' : 'deshabilitar';
        const result = await Swal.fire({
            title: `¿Estás seguro de ${accion} este perfil?`,
            text: `Esta acción cambiará el estado del perfil a "${nuevoEstado ? 'Activo' : 'Inactivo'}".`,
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
                await axios.put(`/api/admin/perfiles-acceso/${perfil.id}`, { ...perfil, estado: nuevoEstado });
                Swal.fire('Éxito', `El perfil ha sido ${accion === 'habilitar' ? 'habilitado' : 'deshabilitado'} correctamente.`, 'success');
                fetchData(); // Refresh data
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo cambiar el estado del perfil.', 'error');
            }
        }
    };

    // Definición de columnas para TanStack Table
    const columns = useMemo(() => [
        {
            accessorKey: 'nombre',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <span onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Nombre del Perfil
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </span>
                    {column.getCanFilter() ? (
                        <Filter column={column} />
                    ) : null}
                </div>
            ),
            cell: info => (
                <p className="font-medium text-gray-900">{info.getValue()}</p>
            ),
            size: 250,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'descripcion',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <span onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Descripción
                        {{
                            asc: ' �',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </span>
                    {column.getCanFilter() ? (
                        <Filter column={column} />
                    ) : null}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-900">{info.getValue()}</p> 
            ),
            size: 300,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'assigned_permissions_count',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <span onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Permisos Asignados
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </span>
                </div>
            ),
            cell: info => (
                <span className="text-gray-900"> {/* Changed text-gray-700 to text-gray-900 */}
                    <span className="font-bold text-indigo-600">{info.getValue()}</span>
                    <span className="text-gray-900"> de {allPermissions.length}</span> {/* Changed text-gray-700 to text-gray-900 */}
                </span>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: false,
        },
        {
            accessorKey: 'estado',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <span onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Estado
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </span>
                    {/* Removed the select filter from here, it's rendered in the main thead loop */}
                </div>
            ),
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
            accessorKey: 'updated_at',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <span onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Última Modificación
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </span>
                </div>
            ),
            cell: info => (
                <span className="text-xs text-gray-900"> {/* Changed text-gray-700 to text-gray-900 */}
                    {info.getValue() ? new Date(info.getValue()).toLocaleString() : 'N/A'}
                </span>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: false,
        },
        {
            id: 'actions',
            header: 'Acciones',
            cell: ({ row }) => (
                <div className="flex justify-center space-x-2">
                    {hasPermission('ADMINISTRACION_PERFILES_ACCESO_EDIT') && (
                        <>
                            <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Perfil">
                                <Edit size={16} />
                            </button>
                            <button onClick={() => handleOpenPermissionsModal(row.original)} className="bg-indigo-600 hover:bg-indigo-700 text-white p-2 rounded-lg" title="Gestionar Permisos">
                                <Settings size={16} />
                            </button>
                            {/* Botones Habilitar/Deshabilitar con validación de permiso */}
                            {row.original.estado ? (
                                <button onClick={() => handleToggleEstado(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Deshabilitar Perfil">
                                    <Ban size={16} />
                                </button>
                            ) : (
                                <button onClick={() => handleToggleEstado(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Habilitar Perfil">
                                    <CheckCircle size={16} />
                                </button>
                            )}
                        </>
                    )}
                </div>
            ),
            size: 130,
            enableSorting: false,
            enableColumnFilter: false,
        },
    ], [allPermissions.length, handleOpenModal, handleOpenPermissionsModal, handleToggleEstado, hasPermission]); // Added handleToggleEstado to dependencies

    const table = useReactTable({
        data: perfilesAcceso,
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
        manualPagination: false,
        manualFiltering: false,
        manualSorting: false,
        initialState: {
            columnVisibility: {}
        },
    });

    if (loading) {
        return <AdministracionSkeleton />;
    }

    return (
        <AuthGuard>
            {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(101vh - 10rem)' }}> */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                    <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Gestión de Perfiles de Acceso</h1>
                    <div className="flex items-center gap-4 self-end md:self-center">
                        {hasPermission('ADMINISTRACION_PERFILES_ACCESO_CREATE') && (
                            <button
                                onClick={() => handleOpenModal('create')}
                                className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300 whitespace-nowrap"
                            >
                                Añadir Nuevo Perfil
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap gap-2 justify-center mt-9"></div>

                <div className="flex-grow overflow-x-auto bg-white rounded-xl shadow-md mt-2"style={{ height: 'calc(89vh - 10rem)' }}>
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
                                                    {/* This is the correct place for the estado filter */}
                                                    {header.id === 'estado' && header.column.getCanFilter() ? (
                                                        <select
                                                            onChange={e => header.column.setFilterValue(e.target.value || undefined)}
                                                            value={(header.column.getFilterValue() ?? 'Todos')}
                                                            className="w-full mt-1 px-2 py-1 text-sm border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                                                            onClick={e => e.stopPropagation()}
                                                        >
                                                            <option value="Todos">Todos</option>
                                                            <option value="Activo">Activo</option>
                                                            <option value="Inactivo">Inactivo</option>
                                                        </select>
                                                    ) : null}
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
                                    <td colSpan={columns.length} className="text-center py-4 text-gray-700">
                                        No se encontraron perfiles de acceso.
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
                            className="px-2 py-1 text-sm border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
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

                {/* Modal para Añadir/Editar Perfil */}
                {isModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-md w-full relative">
                            <button
                                onClick={handleCloseModal}
                                className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
                                title="Cerrar"
                            >
                                <X size={24} />
                            </button>
                            <h2 className="text-3xl font-bold mb-6 text-gray-900">{formMode === 'create' ? 'Añadir Perfil' : 'Editar Perfil'}</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label htmlFor="nombre" className="block text-sm font-medium text-gray-900">Nombre del Perfil</label>
                                    <input type="text" id="nombre" name="nombre" value={formData.nombre} onChange={handleChange} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                </div>
                                <div>
                                    <label htmlFor="descripcion" className="block text-sm font-medium text-gray-900">Descripción</label>
                                    <textarea id="descripcion" name="descripcion" value={formData.descripcion} onChange={handleChange} rows="3" className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"></textarea>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500" />
                                    <label htmlFor="estado" className="ml-2 block text-sm text-gray-900">Perfil Activo</label>
                                </div>
                                <div className="flex justify-end space-x-3 pt-4">
                                    <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancelar</button>
                                    <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Guardar</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Modal de Permisos (NUEVA VERSIÓN) */}
                {isPermissionsModalOpen && selectedPerfilAcceso && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-gray-50 p-6 sm:p-8 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col relative">
                            <button
                                onClick={handleClosePermissionsModal}
                                className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
                                title="Cerrar"
                            >
                                <X size={24} />
                            </button>
                            <h2 className="text-3xl font-bold mb-2 text-gray-900">Administrar Permisos</h2>
                            <p className="text-lg text-indigo-600 font-semibold mb-4">Perfil: {selectedPerfilAcceso.nombre}</p>

                            {permissionsLoading ? (
                                <div className="text-center p-10 text-gray-900">Cargando permisos...</div> 
                            ) : (
                                <>
                                    <div className="relative mb-6">
                                        <input
                                            type="text"
                                            placeholder="Buscar permisos por nombre, módulo o página..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            className="text-gray-900 w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 shadow-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                                        />
                                        <Search size={20} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-900" />
                                    </div>
                                    
                                    <div className="flex-1 overflow-y-auto pr-4 space-y-6">
                                        {Object.keys(groupedPermissions).length > 0 ? (
                                            Object.entries(groupedPermissions).map(([moduleName, pagesInModule]) => (
                                                <div key={moduleName} className="border border-gray-200 rounded-lg bg-white shadow-sm overflow-hidden">
                                                    <div
                                                        className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-100 transition-colors duration-150"
                                                        onClick={() => handleToggleModule(moduleName)}
                                                    >
                                                        <h3 className="text-lg font-bold text-gray-900">{moduleName}</h3>
                                                        <span className="text-sm text-gray-900 font-medium">
                                                            <span className="text-indigo-600 font-bold">{Object.values(pagesInModule).flat().filter(p => assignedPermissions.has(p.id)).length}</span> de {Object.values(pagesInModule).flat().length} permisos
                                                        </span>
                                                        {expandedModules[moduleName] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                                    </div>
                                                    
                                                    {expandedModules[moduleName] && (
                                                        <div className="p-4 border-t border-gray-200">
                                                            {Object.entries(pagesInModule).map(([pageName, permissionsInPage]) => {
                                                                const pageAssignedCount = permissionsInPage.filter(p => assignedPermissions.has(p.id)).length;
                                                                const pageTotalCount = permissionsInPage.length;
                                                                const isPageFullyAssigned = pageAssignedCount === pageTotalCount;
                                                                return (
                                                                    <div key={pageName} className="mb-4">
                                                                        <div className="flex justify-between items-center mb-3">
                                                                            <div className="flex items-center space-x-2">
                                                                                <h4 className="text-md font-semibold text-gray-900">{pageName}</h4>
                                                                                <span className="text-xs text-gray-900 font-medium">
                                                                                    ({pageAssignedCount}/{pageTotalCount})
                                                                                </span>
                                                                            </div>
                                                                            <label className="flex items-center space-x-2 cursor-pointer text-sm text-gray-900">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                                                                    checked={isPageFullyAssigned}
                                                                                    onChange={(e) => handleSelectAllPage(permissionsInPage, e.target.checked)}
                                                                                />
                                                                                <span>Seleccionar Página</span>
                                                                            </label>
                                                                        </div>
                                                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                                                            {permissionsInPage.map(permission => (
                                                                                <label key={permission.id} className="flex items-start space-x-3 p-3 rounded-lg hover:bg-gray-100 cursor-pointer transition duration-150 border border-gray-100">
                                                                                    <input
                                                                                        type="checkbox"
                                                                                        checked={assignedPermissions.has(permission.id)}
                                                                                        onChange={(e) => handlePermissionChange(permission.id, e.target.checked)}
                                                                                        className="h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 mt-0.5"
                                                                                    />
                                                                                    <div>
                                                                                        <span className="font-semibold text-sm text-gray-900">{permission.nombre}</span>
                                                                                        <p className="text-xs text-gray-900 mt-1">{permission.descripcion}</p>
                                                                                    </div>
                                                                                </label>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            ))
                                        ) : (
                                            <div className="text-center p-10 text-gray-900">
                                                No se encontraron permisos que coincidan con la búsqueda.
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                            <div className="flex justify-end space-x-4 pt-6 mt-4 border-t">
                                <button type="button" onClick={handleClosePermissionsModal} className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2.5 px-6 rounded-lg">Cancelar</button>
                                <button type="button" onClick={handleSavePermissions} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-6 rounded-lg">Guardar Cambios</button>
                            </div>
                        </div>
                    </div>
                )}
            {/* </div> */}
        </AuthGuard>
    );
}
