'use client';
import React, { useState, useEffect } from 'react';
import axios from 'axios';

// Coordenadas de comunas (sincronizadas con MapaInteligente.js)
const COORDENADAS_COMUNAS = {
  'ALTO HOSPICIO': { center: [-20.2640, -70.1011], radius: 4000 },
  'ANTOFAGASTA': { center: [-23.6509, -70.3975], radius: 7000 },
  'ARICA': { center: [-18.4783, -70.3126], radius: 5000 },
  'BUIN': { center: [-33.7319, -70.7419], radius: 3000 },
  'CALAMA': { center: [-22.4667, -68.9333], radius: 4000 },
  'CALERA DE TANGO': { center: [-33.6269, -70.7969], radius: 2500 },
  'CAÑETE': { center: [-37.8019, -73.3969], radius: 3000 },
  'CAUQUENES': { center: [-35.9669, -72.3169], radius: 3000 },
  'CERRILLOS': { center: [-33.4969, -70.7069], radius: 3000 },
  'CERRO NAVIA': { center: [-33.4269, -70.7469], radius: 3000 },
  'CHIGUAYANTE': { center: [-36.9269, -73.0269], radius: 2500 },
  'CHILLÁN': { center: [-36.6085, -72.1034], radius: 4000 },
  'CHILLÁN VIEJO': { center: [-36.6269, -72.1269], radius: 3000 },
  'COLINA': { center: [-33.2069, -70.6769], radius: 4000 },
  'CONCEPCIÓN': { center: [-36.8201, -73.0444], radius: 7000 },
  'CONCHALÍ': { center: [-33.3869, -70.6769], radius: 3000 },
  'CONCÓN': { center: [-32.9269, -71.5269], radius: 3000 },
  'CONSTITUCIÓN': { center: [-35.3369, -72.4169], radius: 3000 },
  'COPIAPÓ': { center: [-27.3668, -70.3323], radius: 4000 },
  'COQUIMBO': { center: [-29.9533, -71.3395], radius: 4000 },
  'CORONEL': { center: [-37.0269, -73.1569], radius: 3000 },
  'CURACAVÍ': { center: [-33.4069, -71.1369], radius: 3000 },
  'CURICÓ': { center: [-34.9869, -71.2369], radius: 4000 },
  'EL BOSQUE': { center: [-33.5669, -70.6769], radius: 3000 },
  'EL MONTE': { center: [-33.6869, -71.0169], radius: 3000 },
  'ESTACIÓN CENTRAL': { center: [-33.4569, -70.6969], radius: 3000 },
  'GRANEROS': { center: [-34.0669, -70.7269], radius: 2500 },
  'HUALPÉN': { center: [-36.7869, -73.1569], radius: 3000 },
  'HUECHURABA': { center: [-33.3669, -70.6369], radius: 3000 },
  'INDEPENDENCIA': { center: [-33.4169, -70.6569], radius: 2500 },
  'IQUIQUE': { center: [-20.2140, -69.4472], radius: 5000 },
  'ISLA DE MAIPO': { center: [-33.7569, -70.9069], radius: 2500 },
  'LA CALERA': { center: [-32.7869, -71.2069], radius: 3000 },
  'LA CISTERNA': { center: [-33.5369, -70.6569], radius: 2500 },
  'LA CRUZ': { center: [-32.8269, -71.2269], radius: 2500 },
  'LA FLORIDA': { center: [-33.5169, -70.5969], radius: 4000 },
  'LA GRANJA': { center: [-33.5369, -70.6197], radius: 3000 },
  'LA REINA': { center: [-33.4453, -70.5325], radius: 3000 },
  'LA SERENA': { center: [-29.9027, -71.2519], radius: 5000 },
  'LA UNIÓN': { center: [-40.2969, -73.0869], radius: 3000 },
  'LAMPA': { center: [-33.2869, -70.8769], radius: 3000 },
  'LAS CONDES': { center: [-33.4172, -70.5476], radius: 5000 },
  'LIMACHE': { center: [-32.9869, -71.2669], radius: 3000 },
  'LINARES': { center: [-35.8469, -71.5969], radius: 3000 },
  'LO ESPEJO': { center: [-33.5169, -70.6969], radius: 2500 },
  'LO PRADO': { center: [-33.4469, -70.7269], radius: 2500 },
  'LOS ÁNGELES': { center: [-37.4669, -72.3569], radius: 4000 },
  'LOTA': { center: [-37.0869, -73.1569], radius: 3000 },
  'MACHALÍ': { center: [-34.1869, -70.6569], radius: 3000 },
  'MACUL': { center: [-33.4869, -70.5975], radius: 2500 },
  'MAIPÚ': { center: [-33.5069, -70.7569], radius: 6000 },
  'MAULE': { center: [-35.5269, -71.6769], radius: 2500 },
  'MELIPILLA': { center: [-33.6869, -71.2169], radius: 4000 },
  'MOLINA': { center: [-35.1169, -71.2869], radius: 3000 },
  'MOSTAZAL': { center: [-33.9869, -70.7069], radius: 2500 },
  'NACIMIENTO': { center: [-37.5069, -72.6769], radius: 3000 },
  'ÑUÑOA': { center: [-33.4569, -70.5975], radius: 3500 },
  'OSORNO': { center: [-40.5769, -73.1369], radius: 4000 },
  'P. HURTADO': { center: [-33.5669, -70.8469], radius: 2500 },
  'PADRE DE LAS CASAS': { center: [-38.7669, -72.6069], radius: 3000 },
  'PADRE HURTADO': { center: [-33.5669, -70.8469], radius: 2500 },
  'PAINE': { center: [-33.8169, -70.7469], radius: 3000 },
  'PARRAL': { center: [-36.1469, -71.8269], radius: 3000 },
  'PEDRO AGUIRRE CERDA': { center: [-33.4969, -70.6769], radius: 2500 },
  'PELARCO': { center: [-35.3869, -71.4169], radius: 2500 },
  'PENCO': { center: [-36.7369, -72.9969], radius: 3000 },
  'PEÑAFLOR': { center: [-33.6069, -70.8769], radius: 3000 },
  'PEÑALOLÉN': { center: [-33.4789, -70.5447], radius: 4000 },
  'PITRUFQUÉN': { center: [-38.9869, -72.6469], radius: 3000 },
  'PROVIDENCIA': { center: [-33.4372, -70.6506], radius: 3000 },
  'PUDAHUEL': { center: [-33.4469, -70.7669], radius: 5000 },
  'PUENTE ALTO': { center: [-33.6169, -70.5769], radius: 5000 },
  'PUERTO MONTT': { center: [-41.4693, -72.9424], radius: 5000 },
  'PUERTO VARAS': { center: [-41.3169, -72.9869], radius: 3000 },
  'QUILICURA': { center: [-33.3669, -70.7269], radius: 4000 },
  'QUILLOTA': { center: [-32.8869, -71.2469], radius: 3000 },
  'QUILPUÉ': { center: [-33.0469, -71.4469], radius: 4000 },
  'QUINTA NORMAL': { center: [-33.4269, -70.6969], radius: 3000 },
  'RANCAGUA': { center: [-34.1751, -70.7405], radius: 5000 },
  'RECOLETA': { center: [-33.4069, -70.6469], radius: 3000 },
  'RENCA': { center: [-33.4069, -70.7069], radius: 3000 },
  'RENGO': { center: [-34.4069, -70.8669], radius: 3000 },
  'RÍO BUENO': { center: [-40.3369, -72.9569], radius: 3000 },
  'SAN ANTONIO': { center: [-33.5969, -71.6169], radius: 4000 },
  'SAN BERNARDO': { center: [-33.5969, -70.6969], radius: 4000 },
  'SAN CARLOS': { center: [-36.4269, -71.9569], radius: 3000 },
  'SAN CLEMENTE': { center: [-35.5369, -71.4869], radius: 3000 },
  'SAN FELIPE': { center: [-32.7469, -70.7269], radius: 3000 },
  'SAN FERNANDO': { center: [-34.5869, -70.9869], radius: 3000 },
  'SAN JAVIER': { center: [-35.5969, -71.7269], radius: 3000 },
  'SAN JOAQUÍN': { center: [-33.4969, -70.6297], radius: 2000 },
  'SAN JOSÉ DEL MAIPO': { center: [-33.6469, -70.3569], radius: 3000 },
  'SAN MIGUEL': { center: [-33.4969, -70.6469], radius: 2500 },
  'SAN PEDRO DE LA PAZ': { center: [-36.8469, -73.1169], radius: 3000 },
  'SAN RAMÓN': { center: [-33.5369, -70.6769], radius: 2500 },
  'SAN VICENTE': { center: [-34.4369, -71.0769], radius: 3000 },
  'SANTA CRUZ': { center: [-34.6369, -71.3669], radius: 3000 },
  'SANTIAGO': { center: [-33.4489, -70.6693], radius: 8000 },
  'TALAGANTE': { center: [-33.6669, -70.9269], radius: 3000 },
  'TALCA': { center: [-35.4264, -71.6554], radius: 5000 },
  'TALCAHUANO': { center: [-36.7167, -73.1167], radius: 4000 },
  'TEMUCO': { center: [-38.7359, -72.5904], radius: 6000 },
  'VALDIVIA': { center: [-39.8142, -73.2459], radius: 5000 },
  'VALPARAÍSO': { center: [-33.0472, -71.6127], radius: 8000 },
  'VILCÚN': { center: [-38.6769, -72.2269], radius: 2500 },
  'VILLA ALEMANA': { center: [-33.0469, -71.3769], radius: 3000 },
  'VIÑA DEL MAR': { center: [-33.0153, -71.5510], radius: 6000 },
  'CAMARONES': { center: [-18.9191, -69.4532], radius: 2500 },
  'GENERAL LAGOS': { center: [-17.7863, -69.5452], radius: 2500 },
  'PUTRE': { center: [-18.2052, -69.4946], radius: 2500 },
  'CAMIÑA': { center: [-19.2855, -69.4074], radius: 2500 },
  'COLCHANE': { center: [-19.3585, -68.7207], radius: 2500 },
  'HUARA': { center: [-19.9617, -69.8691], radius: 2500 },
  'PICA': { center: [-20.489, -69.3225], radius: 2500 },
  'POZO ALMONTE': { center: [-20.2791, -69.7609], radius: 3000 },
  'MEJILLONES': { center: [-23.0918, -70.4713], radius: 3000 },
  'SIERRA GORDA': { center: [-22.8964, -69.22], radius: 2500 },
  'TALTAL': { center: [-25.3617, -70.466], radius: 3000 },
  'OLLAGÜE': { center: [-21.1947, -68.2992], radius: 2500 },
  'SAN PEDRO DE ATACAMA': { center: [-22.9085, -68.1356], radius: 3000 },
  'MARÍA ELENA': { center: [-22.3501, -69.6565], radius: 2500 },
  'TOCOPILLA': { center: [-22.0871, -70.1924], radius: 3000 },
  'CHAÑARAL': { center: [-26.3588, -70.5793], radius: 3000 },
  'DIEGO DE ALMAGRO': { center: [-26.3699, -69.9809], radius: 3000 },
  'CALDERA': { center: [-27.0715, -70.817], radius: 3000 },
  'TIERRA AMARILLA': { center: [-27.5673, -70.2154], radius: 3000 },
  'ALTO DEL CARMEN': { center: [-28.8183, -70.3968], radius: 2500 },
  'FREIRINA': { center: [-28.5618, -71.0896], radius: 2500 },
  'HUASCO': { center: [-28.4665, -71.2216], radius: 3000 },
  'VALLENAR': { center: [-28.6113, -70.7266], radius: 3000 },
  'CANELA': { center: [-31.4502, -71.5606], radius: 2500 },
  'ILLAPEL': { center: [-31.5777, -71.1642], radius: 3000 },
  'LOS VILOS': { center: [-31.9172, -71.5014], radius: 3000 },
  'SALAMANCA': { center: [-31.8024, -70.9259], radius: 3000 },
  'ANDACOLLO': { center: [-30.2274, -71.0571], radius: 2500 },
  'LA HIGUERA': { center: [-29.5000, -71.2828], radius: 2500 },
  'PAIGUANO': { center: [-30.0378, -70.5069], radius: 2500 },
  'VICUÑA': { center: [-30.0189, -70.7150], radius: 3000 },
  'OVALLE': { center: [-30.5989, -71.1889], radius: 4000 },
  'COMBARBALÁ': { center: [-31.1800, -71.0039], radius: 2500 },
  'MONTE PATRIA': { center: [-30.7750, -70.9428], radius: 3000 },
  'PUNITAQUI': { center: [-30.8328, -71.2600], radius: 2500 },
  'RÍO HURTADO': { center: [-30.2728, -70.6669], radius: 2500 },
  'CASABLANCA': { center: [-33.3250, -71.4100], radius: 3000 },
  'JUAN FERNÁNDEZ': { center: [-33.6328, -78.8669], radius: 2500 },
  'PUCHUNCAVÍ': { center: [-32.7478, -71.3978], radius: 3000 },
  'QUINTERO': { center: [-32.8450, -71.4669], radius: 3000 },
  'ISLA DE PASCUA': { center: [-27.1127, -109.3497], radius: 3000 },
  'LOS ANDES': { center: [-32.8339, -70.5969], radius: 4000 },
  'CALLE LARGA': { center: [-32.8669, -70.6169], radius: 2500 },
  'RINCONADA': { center: [-32.8369, -70.7369], radius: 2500 },
  'SAN ESTEBAN': { center: [-32.7969, -70.5869], radius: 2500 },
  'LA LIGUA': { center: [-32.4469, -71.2269], radius: 3000 },
  'CABILDO': { center: [-32.4369, -71.1069], radius: 2500 },
  'PAPUDO': { center: [-32.5069, -71.4469], radius: 2500 },
  'PETORCA': { center: [-32.2569, -70.9369], radius: 2500 },
  'ZAPALLAR': { center: [-32.5569, -71.4669], radius: 2500 },
  'HIJUELAS': { center: [-32.8169, -71.1669], radius: 2500 },
  'NOGALES': { center: [-32.7269, -71.2169], radius: 2500 },
  'ALGARROBO': { center: [-33.3669, -71.6669], radius: 3000 },
  'CARTAGENA': { center: [-33.5569, -71.6069], radius: 3000 },
  'EL QUISCO': { center: [-33.3969, -71.7069], radius: 2500 },
  'EL TABO': { center: [-33.4469, -71.6569], radius: 2500 },
  'SANTO DOMINGO': { center: [-33.6569, -71.6169], radius: 3000 },
  'CATEMU': { center: [-32.7869, -70.8669], radius: 2500 },
  'LLAILLAY': { center: [-32.8469, -70.9569], radius: 3000 },
  'PANQUEHUE': { center: [-32.8169, -70.8169], radius: 2500 },
  'PUTAENDO': { center: [-32.6269, -70.7169], radius: 3000 },
  'SANTA MARÍA': { center: [-32.7569, -70.6869], radius: 2500 },
  'OLMUÉ': { center: [-32.9969, -71.1969], radius: 3000 },
  'CODEGUA': { center: [-34.0369, -70.6669], radius: 2500 },
  'COINCO': { center: [-34.2669, -70.9669], radius: 2500 },
  'COLTAUCO': { center: [-34.2969, -71.0969], radius: 2500 },
  'DOÑIHUE': { center: [-34.2369, -70.9669], radius: 2500 },
  'LAS CABRAS': { center: [-34.2969, -71.3169], radius: 2500 },
  'MALLOA': { center: [-34.4369, -70.9569], radius: 2500 },
  'OLIVAR': { center: [-34.2169, -71.0869], radius: 2500 },
  'PEUMO': { center: [-34.3969, -71.1769], radius: 2500 },
  'PICHIDEGUA': { center: [-34.3569, -71.2869], radius: 2500 },
  'QUINTA DE TILCOCO': { center: [-34.3669, -71.0869], radius: 2500 },
  'REQUÍNOA': { center: [-34.3069, -70.8469], radius: 3000 },
  'PICHILEMU': { center: [-34.3869, -72.0069], radius: 3000 },
  'LA ESTRELLA': { center: [-34.1969, -71.6769], radius: 2500 },
  'LITUECHE': { center: [-34.1169, -71.7269], radius: 2500 },
  'MARCHIHUE': { center: [-34.4069, -71.6269], radius: 2500 },
  'NAVIDAD': { center: [-33.9569, -71.8369], radius: 2500 },
  'PAREDONES': { center: [-34.6469, -71.5569], radius: 2500 },
  'CHÉPICA': { center: [-34.7369, -71.2769], radius: 2500 },
  'CHIMBARONGO': { center: [-34.7169, -71.0469], radius: 3000 },
  'LOLOL': { center: [-34.7269, -71.6469], radius: 2500 },
  'NANCAGUA': { center: [-34.6669, -71.2069], radius: 2500 },
  'PALMILLA': { center: [-34.5969, -71.3569], radius: 2500 },
  'PERALILLO': { center: [-34.4769, -71.4769], radius: 2500 },
  'PLACILLA': { center: [-34.6369, -71.1169], radius: 2500 },
  'PUMANQUE': { center: [-34.6269, -71.5169], radius: 2500 },
  'CUREPTO': { center: [-35.0869, -72.0169], radius: 2500 },
  'EMPEDRADO': { center: [-35.5669, -72.0469], radius: 2500 },
  'PENCAHUE': { center: [-35.3869, -71.7969], radius: 2500 },
  'RÍO CLARO': { center: [-35.2869, -71.2669], radius: 2500 },
  'SAN RAFAEL': { center: [-35.3369, -71.4669], radius: 2500 },
  'CHANCO': { center: [-35.7369, -72.5469], radius: 2500 },
  'PELLUHUE': { center: [-35.8169, -72.5769], radius: 2500 },
  'HUALAÑÉ': { center: [-34.9669, -71.8169], radius: 2500 },
  'LICANTÉN': { center: [-34.5869, -71.9669], radius: 2500 }
};

const DiagnosticoMapa = ({ isOpen, onClose }) => {
  const [regionesComunas, setRegionesComunas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [diagnostico, setDiagnostico] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await axios.get('/api/admin_clientes/regiones-comunas');
        const data = response.data;
        setRegionesComunas(data);
        
        // Realizar diagnóstico
        const datosActivos = data.filter(item => item.estado === true || item.estado === 1);
        
        const diagnosticoResultado = {
          totalRegistros: data.length,
          registrosActivos: datosActivos.length,
          comunasConCoordenadas: [],
          comunasSinCoordenadas: [],
          coordenadasDisponibles: Object.keys(COORDENADAS_COMUNAS),
          elementosQueSeMostrarianEnMapa: 0
        };
        
        datosActivos.forEach(item => {
          const comunaKey = item.comuna.toUpperCase();
          const coordenadas = COORDENADAS_COMUNAS[comunaKey];
          
          if (coordenadas) {
            diagnosticoResultado.comunasConCoordenadas.push({
              original: item.comuna,
              key: comunaKey,
              coordenadas: coordenadas,
              zona: item.zona,
              validacion: item.tipo_validacion
            });
            diagnosticoResultado.elementosQueSeMostrarianEnMapa++;
          } else {
            diagnosticoResultado.comunasSinCoordenadas.push({
              original: item.comuna,
              key: comunaKey,
              zona: item.zona,
              validacion: item.tipo_validacion
            });
          }
        });
        
        setDiagnostico(diagnosticoResultado);
        setError(null);
      } catch (error) {
        console.error('Error al cargar datos:', error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    if (isOpen) {
      fetchData();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white p-6 rounded-lg shadow-lg">
          <p className="text-black">Realizando diagnóstico...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white p-6 rounded-lg shadow-lg max-w-md">
          <h2 className="text-xl font-bold mb-4 text-red-600">❌ Error en Diagnóstico</h2>
          <p className="text-red-600 mb-4">Error: {error}</p>
          <button
            onClick={onClose}
            className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
          >
            Cerrar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-black">🔧 Diagnóstico del Mapa</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl font-bold"
          >
            ×
          </button>
        </div>
        
        <div className="p-6">
          {diagnostico && (
            <>
              {/* Resumen del diagnóstico */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-3 text-black">📊 Resumen del Diagnóstico</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Total de Registros</p>
                    <p className="text-2xl font-bold text-blue-600">{diagnostico.totalRegistros}</p>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Registros Activos</p>
                    <p className="text-2xl font-bold text-green-600">{diagnostico.registrosActivos}</p>
                  </div>
                  <div className="bg-yellow-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Con Coordenadas</p>
                    <p className="text-2xl font-bold text-yellow-600">{diagnostico.comunasConCoordenadas.length}</p>
                  </div>
                  <div className="bg-red-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Sin Coordenadas</p>
                    <p className="text-2xl font-bold text-red-600">{diagnostico.comunasSinCoordenadas.length}</p>
                  </div>
                </div>
              </div>

              {/* Resultado del diagnóstico */}
              <div className="mb-6">
                <div className={`p-4 rounded-lg ${
                  diagnostico.elementosQueSeMostrarianEnMapa > 0 
                    ? 'bg-green-50 border border-green-200' 
                    : 'bg-red-50 border border-red-200'
                }`}>
                  <h3 className={`text-lg font-semibold mb-2 ${
                    diagnostico.elementosQueSeMostrarianEnMapa > 0 
                      ? 'text-green-800' 
                      : 'text-red-800'
                  }`}>
                    {diagnostico.elementosQueSeMostrarianEnMapa > 0 
                      ? '✅ El mapa debería mostrar elementos' 
                      : '❌ El mapa NO mostrará elementos'
                    }
                  </h3>
                  <p className={diagnostico.elementosQueSeMostrarianEnMapa > 0 ? 'text-green-700' : 'text-red-700'}>
                    Se encontraron <strong>{diagnostico.elementosQueSeMostrarianEnMapa}</strong> comunas con coordenadas válidas.
                  </p>
                </div>
              </div>

              {/* Comunas con coordenadas */}
              {diagnostico.comunasConCoordenadas.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-3 text-green-800">✅ Comunas que SÍ aparecerán en el mapa</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full bg-white border border-gray-200">
                      <thead className="bg-green-50">
                        <tr>
                          <th className="px-4 py-2 text-left text-black border-b">Comuna Original</th>
                          <th className="px-4 py-2 text-left text-black border-b">Clave Generada</th>
                          <th className="px-4 py-2 text-left text-black border-b">Coordenadas</th>
                          <th className="px-4 py-2 text-left text-black border-b">Zona</th>
                          <th className="px-4 py-2 text-left text-black border-b">Validación</th>
                        </tr>
                      </thead>
                      <tbody>
                        {diagnostico.comunasConCoordenadas.map((item, index) => (
                          <tr key={index} className={index % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                            <td className="px-4 py-2 text-black border-b font-medium">{item.original}</td>
                            <td className="px-4 py-2 text-black border-b font-mono text-sm">{item.key}</td>
                            <td className="px-4 py-2 text-black border-b text-sm">
                              [{item.coordenadas.center[0].toFixed(4)}, {item.coordenadas.center[1].toFixed(4)}]
                            </td>
                            <td className="px-4 py-2 text-black border-b">{item.zona || 'N/A'}</td>
                            <td className="px-4 py-2 text-black border-b">{item.validacion || 'N/A'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Comunas sin coordenadas */}
              {diagnostico.comunasSinCoordenadas.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-3 text-red-800">❌ Comunas que NO aparecerán en el mapa</h3>
                  <div className="bg-red-50 p-4 rounded-lg mb-4">
                    <p className="text-red-700 text-sm">
                      <strong>Problema:</strong> Estas comunas no tienen coordenadas definidas en el archivo MapaInteligente.js
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full bg-white border border-gray-200">
                      <thead className="bg-red-50">
                        <tr>
                          <th className="px-4 py-2 text-left text-black border-b">Comuna Original</th>
                          <th className="px-4 py-2 text-left text-black border-b">Clave Generada</th>
                          <th className="px-4 py-2 text-left text-black border-b">Zona</th>
                          <th className="px-4 py-2 text-left text-black border-b">Validación</th>
                          <th className="px-4 py-2 text-left text-black border-b">Solución</th>
                        </tr>
                      </thead>
                      <tbody>
                        {diagnostico.comunasSinCoordenadas.map((item, index) => (
                          <tr key={index} className={index % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                            <td className="px-4 py-2 text-black border-b font-medium">{item.original}</td>
                            <td className="px-4 py-2 text-black border-b font-mono text-sm">{item.key}</td>
                            <td className="px-4 py-2 text-black border-b">{item.zona || 'N/A'}</td>
                            <td className="px-4 py-2 text-black border-b">{item.validacion || 'N/A'}</td>
                            <td className="px-4 py-2 text-black border-b text-sm">
                              <code className="bg-gray-100 px-2 py-1 rounded text-xs">
                                '{item.key}': {`{ center: [lat, lng], radius: 5000 }`}
                              </code>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Coordenadas disponibles */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-3 text-blue-800">📍 Coordenadas Disponibles en el Sistema</h3>
                <div className="bg-blue-50 p-4 rounded-lg">
                  <p className="text-blue-700 text-sm mb-3">
                    Total de comunas con coordenadas definidas: <strong>{diagnostico.coordenadasDisponibles.length}</strong>
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                    {diagnostico.coordenadasDisponibles.map((comuna, index) => (
                      <span key={index} className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-mono">
                        {comuna}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recomendaciones */}
              <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                <h4 className="font-semibold text-yellow-800 mb-2">💡 Recomendaciones</h4>
                <ul className="text-sm text-yellow-700 space-y-1">
                  {diagnostico.comunasSinCoordenadas.length > 0 && (
                    <li>• Agregar coordenadas para las {diagnostico.comunasSinCoordenadas.length} comunas faltantes en COORDENADAS_COMUNAS</li>
                  )}
                  {diagnostico.elementosQueSeMostrarianEnMapa === 0 && (
                    <li>• <strong>CRÍTICO:</strong> Ninguna comuna se mostrará en el mapa. Verificar nombres de comunas en la base de datos.</li>
                  )}
                  <li>• Verificar que los nombres de comunas en la base de datos coincidan exactamente con las claves en COORDENADAS_COMUNAS</li>
                  <li>• Considerar agregar más comunas principales de Chile al diccionario de coordenadas</li>
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default DiagnosticoMapa;