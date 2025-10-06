'use client';
import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Circle, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Layers } from 'lucide-react';

// Configurar iconos de Leaflet
if (typeof window !== 'undefined') {
  delete L.Icon.Default.prototype._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  });
}

// Coordenadas aproximadas de regiones de Chile
const COORDENADAS_REGIONES = {
  'REGIÓN DE ARICA Y PARINACOTA': { center: [-18.4783, -70.3126], zoom: 9 },
  'REGIÓN DE TARAPACÁ': { center: [-20.2140, -69.4472], zoom: 8 },
  'REGIÓN DE ANTOFAGASTA': { center: [-23.6509, -70.3975], zoom: 7 },
  'REGIÓN DE ATACAMA': { center: [-27.3668, -70.3323], zoom: 7 },
  'REGIÓN DE COQUIMBO': { center: [-29.9533, -71.3395], zoom: 8 },
  'REGIÓN DE VALPARAÍSO': { center: [-32.9442, -71.3436], zoom: 8 },
  'REGIÓN METROPOLITANA': { center: [-33.4489, -70.6693], zoom: 9 },
  'REGIÓN DEL LIBERTADOR GENERAL BERNARDO O\'HIGGINS': { center: [-34.1751, -70.7405], zoom: 8 },
  'REGIÓN DEL MAULE': { center: [-35.4264, -71.6554], zoom: 8 },
  'REGIÓN DE ÑUBLE': { center: [-36.6085, -72.1034], zoom: 8 },
  'REGIÓN DEL BIOBÍO': { center: [-37.4689, -72.3527], zoom: 8 },
  'REGIÓN DE LA ARAUCANÍA': { center: [-38.9489, -72.3311], zoom: 8 },
  'REGIÓN DE LOS RÍOS': { center: [-39.8142, -73.2459], zoom: 8 },
  'REGIÓN DE LOS LAGOS': { center: [-41.4693, -72.9424], zoom: 7 },
  'REGIÓN DE AYSÉN DEL GENERAL CARLOS IBÁÑEZ DEL CAMPO': { center: [-45.5752, -72.0662], zoom: 6 },
  'REGIÓN DE MAGALLANES Y DE LA ANTÁRTICA CHILENA': { center: [-53.1638, -70.9171], zoom: 5 }
};

// Coordenadas aproximadas de todas las comunas en la base de datos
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
  
  // Comunas adicionales basadas en coordenadas oficiales
  'CAMARONES': { center: [-18.9191, -69.4532], radius: 2500 },
  'GENERAL LAGOS': { center: [-17.7863, -69.5452], radius: 2500 },
  'PUTRE': { center: [-18.2052, -69.4946], radius: 2500 },
  'ALTO HOSPICIO': { center: [-20.2418, -70.0762], radius: 3000 },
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
  
  // Región del Maule
  'CUREPTO': { center: [-35.0869, -72.0169], radius: 2500 },
  'EMPEDRADO': { center: [-35.5669, -72.0469], radius: 2500 },
  'PENCAHUE': { center: [-35.3869, -71.7969], radius: 2500 },
  'RÍO CLARO': { center: [-35.2869, -71.2669], radius: 2500 },
  'SAN RAFAEL': { center: [-35.3369, -71.4669], radius: 2500 },
  'CAUQUENES': { center: [-35.9669, -72.3169], radius: 3000 },
  'CHANCO': { center: [-35.7369, -72.5469], radius: 2500 },
  'PELLUHUE': { center: [-35.8169, -72.5769], radius: 2500 },
  'HUALAÑÉ': { center: [-34.9669, -71.8169], radius: 2500 },
  'LICANTÉN': { center: [-34.5869, -71.9669], radius: 2500 },
  'RAUCO': { center: [-34.9369, -71.3169], radius: 2500 },
  'ROMERAL': { center: [-34.9669, -71.1369], radius: 2500 },
  'SAGRADA FAMILIA': { center: [-35.0169, -71.3669], radius: 2500 },
  'TENO': { center: [-34.8669, -71.1669], radius: 2500 },
  'VICHUQUÉN': { center: [-34.8869, -72.0069], radius: 2500 },
  'COLBÚN': { center: [-35.6969, -71.4069], radius: 3000 },
  'LONGAVÍ': { center: [-35.9669, -71.6869], radius: 3000 },
  'RETIRO': { center: [-36.0469, -71.5469], radius: 2500 },
  'VILLA ALEGRE': { center: [-35.6669, -71.7669], radius: 2500 },
  'YERBAS BUENAS': { center: [-35.7669, -71.5669], radius: 2500 },
  
  // Región de Ñuble
  'COBQUECURA': { center: [-36.1369, -72.7869], radius: 2500 },
  'COELEMU': { center: [-36.4869, -72.7069], radius: 2500 },
  'NINHUE': { center: [-36.4069, -72.3969], radius: 2500 },
  'PORTEZUELO': { center: [-36.5269, -72.4669], radius: 2500 },
  'QUIRIHUE': { center: [-36.2769, -72.5469], radius: 2500 },
  'RÁNQUIL': { center: [-36.6969, -72.5869], radius: 2500 },
  'TREGUACO': { center: [-36.4269, -72.6669], radius: 2500 },
  'BULNES': { center: [-36.7469, -72.2969], radius: 3000 },
  'EL CARMEN': { center: [-36.9069, -71.9669], radius: 2500 },
  'PEMUCO': { center: [-36.9769, -72.1069], radius: 2500 },
  'PINTO': { center: [-36.6969, -71.9069], radius: 2500 },
  'QUILLÓN': { center: [-36.7369, -72.4669], radius: 2500 },
  'SAN IGNACIO': { center: [-36.8069, -72.0369], radius: 2500 },
  'YUNGAY': { center: [-37.1069, -72.0069], radius: 3000 },
  'COIHUECO': { center: [-36.6269, -71.8369], radius: 2500 },
  'ÑIQUÉN': { center: [-36.2269, -71.9069], radius: 2500 },
  'SAN FABIÁN': { center: [-36.5669, -71.5469], radius: 2500 },
  'SAN NICOLÁS': { center: [-36.4969, -72.2169], radius: 2500 },
  
  // Región del Biobío
  'FLORIDA': { center: [-36.8169, -72.6569], radius: 2500 },
  'HUALQUI': { center: [-36.9769, -72.9369], radius: 2500 },
  'SANTA JUANA': { center: [-37.1669, -72.9269], radius: 2500 },
  'TOMÉ': { center: [-36.6169, -72.9569], radius: 3000 },
  'LEBU': { center: [-37.6069, -73.6569], radius: 3000 },
  'ARAUCO': { center: [-37.2469, -73.3169], radius: 3000 },
  'CAÑETE': { center: [-37.7969, -73.3969], radius: 3000 },
  'CONTULMO': { center: [-38.0069, -73.2269], radius: 2500 },
  'CURANILAHUE': { center: [-37.4769, -73.3469], radius: 3000 },
  'LOS ÁLAMOS': { center: [-37.6269, -73.4469], radius: 2500 },
  'TIRÚA': { center: [-38.3369, -73.4969], radius: 2500 },
  'ANTUCO': { center: [-37.1769, -71.6969], radius: 2500 },
  'CABRERO': { center: [-37.0369, -72.4069], radius: 3000 },
  'LAJA': { center: [-37.2669, -72.7069], radius: 3000 },
  'MULCHÉN': { center: [-37.7169, -72.2369], radius: 3000 },
  'NEGRETE': { center: [-37.5869, -72.5169], radius: 2500 },
  'QUILACO': { center: [-37.6769, -71.9669], radius: 2500 },
  'QUILLECO': { center: [-37.4669, -71.9469], radius: 2500 },
  'SAN ROSENDO': { center: [-37.2569, -72.7069], radius: 2500 },
  'SANTA BÁRBARA': { center: [-37.6669, -72.0169], radius: 3000 },
  'TUCAPEL': { center: [-37.2869, -71.8669], radius: 2500 },
  'YUMBEL': { center: [-37.0969, -72.5569], radius: 2500 },
  'ALTO BIOBÍO': { center: [-37.8069, -71.3069], radius: 3000 }
};

// Función para obtener color según porcentaje de zona
const getColorByZone = (zona) => {
  if (!zona || zona === '' || zona === null) {
    return { color: '#DBD0CE', name: 'Sin Datos' }; // Rojo para sin datos
  }
  
  // Limpiar el valor: remover '%' y espacios, luego convertir a número
  const cleanZona = String(zona).replace('%', '').trim();
  const percentage = parseFloat(cleanZona);
  
  if (isNaN(percentage)) {
    return { color: '#dc2626', name: 'Sin Datos' }; // Rojo para datos inválidos
  }
  
  if (percentage >= 0 && percentage <= 20) {
    return { color: '#dc2626', name: 'Zona Crítica (0-20%)' }; // Rojo
  } else if (percentage >= 21 && percentage <= 50) {
    return { color: '#f59e0b', name: 'Zona Limitada (21-50%)' }; // Amarillo
  } else if (percentage >= 51 && percentage <= 100) {
    return { color: '#10b981', name: 'Zona Óptima (51-100%)' }; // Verde
  } else {
    return { color: '#dc2626', name: 'Fuera de Rango' }; // Rojo para valores fuera de rango
  }
};

// Función para obtener color según tipo de validación
const getColorByValidation = (tipoValidacion) => {
  if (!tipoValidacion || tipoValidacion === '' || tipoValidacion === null) {
    return { color: '#6b7280', name: 'Sin Validación' }; // Gris para sin datos
  }
  
  const tipo = tipoValidacion.toLowerCase();
  
  if (tipo.includes('carnet') || tipo.includes('cedula') || tipo.includes('documento')) {
    return { color: '#6b7280', name: 'Validación por Carnet' }; // Gris
  } else if (tipo.includes('facial') || tipo.includes('biometric') || tipo.includes('rostro')) {
    return { color: '#06b6d4', name: 'Validación Facial' }; // Celeste
  } else {
    return { color: '#6b7280', name: 'Otro Tipo' }; // Gris por defecto
  }
};

// Componente para controlar la vista del mapa
const MapController = ({ region, comuna }) => {
  const map = useMap();
  
  useEffect(() => {
    if (comuna && COORDENADAS_COMUNAS[comuna.toUpperCase()]) {
      const coords = COORDENADAS_COMUNAS[comuna.toUpperCase()];
      map.setView(coords.center, 12);
    } else if (region && COORDENADAS_REGIONES[region.toUpperCase()]) {
      const coords = COORDENADAS_REGIONES[region.toUpperCase()];
      map.setView(coords.center, coords.zoom);
    }
  }, [map, region, comuna]);
  
  return null;
};

// Componente principal del mapa inteligente
const MapaInteligente = ({ 
  isOpen, 
  onClose, 
  selectedRegion = '', 
  selectedComuna = '',
  regionesComunas = [] 
}) => {
  const [filters, setFilters] = useState({
    showZones: true,
    showValidations: true,
    showOnlySelected: false
  });
  const [selectedLayer, setSelectedLayer] = useState('zones'); // 'zones' o 'validations'
  const [mapType, setMapType] = useState('street'); // 'street', 'satellite', 'terrain', 'dark', 'watercolor'

  // Configuración de tipos de mapa
  const mapTypes = {
    street: {
      name: '🗺️ Calles',
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '© OpenStreetMap contributors'
    },
    satellite: {
      name: '🛰️ Satélite',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: '© Esri, Maxar, GeoEye, Earthstar Geographics'
    },
    terrain: {
      name: '🏔️ Terreno',
      url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      attribution: '© OpenTopoMap contributors'
    },
    dark: {
      name: '🌙 Oscuro',
      url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      attribution: '© CARTO'
    },
    watercolor: {
      name: '🎨 Acuarela',
      url: 'https://stamen-tiles-{s}.a.ssl.fastly.net/watercolor/{z}/{x}/{y}.jpg',
      attribution: '© Stamen Design'
    }
  };

  // Los datos vienen como prop, no necesitamos cargarlos aquí
  console.log('MapaInteligente - Props recibidas:', { 
    regionesComunasLength: regionesComunas.length,
    regionesComunas: regionesComunas.slice(0, 3),
    selectedRegion,
    selectedComuna
  });

  // Filtrar datos según filtros activos
  const filteredData = useMemo(() => {
    console.log('MapaInteligente - Procesando datos:', regionesComunas);
    let data = regionesComunas.filter(item => item.estado === 1 || item.estado === '1' || item.estado === true);
    console.log('MapaInteligente - Datos después de filtrar por estado:', data);
    
    if (filters.showOnlySelected && (selectedRegion || selectedComuna)) {
      data = data.filter(item => {
        const matchRegion = !selectedRegion || item.region === selectedRegion;
        const matchComuna = !selectedComuna || item.comuna === selectedComuna;
        return matchRegion && matchComuna;
      });
    }
    
    return data;
  }, [regionesComunas, filters.showOnlySelected, selectedRegion, selectedComuna]);

  // Generar elementos del mapa según la capa seleccionada
  const mapElements = useMemo(() => {
    console.log('Datos filtrados para el mapa:', filteredData);
    
    return filteredData.map((item, index) => {
      const comunaKey = item.comuna.toUpperCase();
      const coordenadas = COORDENADAS_COMUNAS[comunaKey];
      
      console.log(`Comuna: ${item.comuna} -> Key: ${comunaKey} -> Coordenadas:`, coordenadas);
      
      if (!coordenadas) {
        console.warn(`No se encontraron coordenadas para la comuna: ${item.comuna} (${comunaKey})`);
        return null;
      }
      
      let colorInfo, opacity;
      
      if (selectedLayer === 'zones') {
        colorInfo = getColorByZone(item.zona);
        opacity = 0.15;
      } else {
        colorInfo = getColorByValidation(item.tipo_validacion);
        opacity = 0.12;
      }
      
      return (
        <Circle
          key={`${selectedLayer}-${index}-${item.id}`}
          center={coordenadas.center}
          radius={coordenadas.radius}
          pathOptions={{
            color: colorInfo.color,
            fillColor: colorInfo.color,
            fillOpacity: opacity,
            weight: 2
          }}
        >
          <Popup>
            <div className="text-black p-2">
              <h3 className="font-bold text-lg mb-2">{item.comuna}</h3>
              <p><strong>Región:</strong> {item.region}</p>
              <p><strong>Zona:</strong> {item.zona ? (String(item.zona).includes('%') ? item.zona : `${item.zona}%`) : 'Sin datos'}</p>
              <p><strong>Tipo Validación:</strong> {item.tipo_validacion || 'Sin datos'}</p>
              <p><strong>Estado:</strong> {item.estado ? 'Activo' : 'Inactivo'}</p>
              {selectedLayer === 'zones' && (
                <p><strong>Clasificación:</strong> {colorInfo.name}</p>
              )}
              {selectedLayer === 'validations' && (
                <p><strong>Validación:</strong> {colorInfo.name}</p>
              )}
            </div>
          </Popup>
        </Circle>
      );
    }).filter(Boolean);
  }, [filteredData, selectedLayer]);

  // Generar leyenda
  const legend = useMemo(() => {
    console.log('MapaInteligente - Calculando leyenda con filteredData:', filteredData);
    
    if (selectedLayer === 'zones') {
      const criticas = filteredData.filter(item => {
        const cleanZona = String(item.zona || '').replace('%', '').trim();
        const zona = parseFloat(cleanZona);
        return !isNaN(zona) && zona >= 0 && zona <= 20;
      });
      
      const limitadas = filteredData.filter(item => {
        const cleanZona = String(item.zona || '').replace('%', '').trim();
        const zona = parseFloat(cleanZona);
        return !isNaN(zona) && zona >= 21 && zona <= 50;
      });
      
      const optimas = filteredData.filter(item => {
        const cleanZona = String(item.zona || '').replace('%', '').trim();
        const zona = parseFloat(cleanZona);
        return !isNaN(zona) && zona >= 51 && zona <= 100;
      });
      
      const sinDatos = filteredData.filter(item => {
        const cleanZona = String(item.zona || '').replace('%', '').trim();
        const zona = parseFloat(cleanZona);
        return isNaN(zona) || !item.zona;
      });
      
      console.log('MapaInteligente - Estadísticas de zonas:', {
        criticas: criticas.length,
        limitadas: limitadas.length,
        optimas: optimas.length,
        sinDatos: sinDatos.length,
        total: filteredData.length
      });
      
      return [
        { color: '#dc2626', label: 'Zona Crítica (0-20%)', count: criticas.length },
        { color: '#f59e0b', label: 'Zona Limitada (21-50%)', count: limitadas.length },
        { color: '#10b981', label: 'Zona Óptima (51-100%)', count: optimas.length },
        { color: '#DBD0CE', label: 'Sin Datos', count: sinDatos.length }
      ];
    } else {
      return [
        { color: '#6b7280', label: 'Validación por Carnet', count: filteredData.filter(item => {
          const tipo = (item.tipo_validacion || '').toLowerCase();
          return tipo.includes('carnet') || tipo.includes('cedula') || tipo.includes('documento');
        }).length },
        { color: '#06b6d4', label: 'Validación Facial', count: filteredData.filter(item => {
          const tipo = (item.tipo_validacion || '').toLowerCase();
          return tipo.includes('facial') || tipo.includes('biometric') || tipo.includes('rostro');
        }).length },
        { color: '#6b7280', label: 'Sin Validación', count: filteredData.filter(item => {
          return !item.tipo_validacion || item.tipo_validacion === '';
        }).length }
      ];
    }
  }, [filteredData, selectedLayer]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full h-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden border border-gray-200">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">Mapa Inteligente de Zonas</h2>
            <p className="text-sm text-gray-600 mt-1">Visualización interactiva de cobertura y validaciones</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full p-2 transition-all duration-200"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-4 p-5 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-blue-50">
          {/* Selector de Capa */}
          <div className="flex items-center gap-2">
            <Layers className="text-gray-600" size={20} />
            <select
              value={selectedLayer}
              onChange={(e) => setSelectedLayer(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm"
            >
              <option value="zones">Zonas por Porcentaje</option>
              <option value="validations">Tipos de Validación</option>
            </select>
          </div>

          {/* Selector de Tipo de Mapa */}
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
            </svg>
            <select
              value={mapType}
              onChange={(e) => setMapType(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white shadow-sm"
            >
              {Object.entries(mapTypes).map(([key, type]) => (
                <option key={key} value={key}>{type.name}</option>
              ))}
            </select>
          </div>

          {/* Filtros */}
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-black">
              <input
                type="checkbox"
                checked={filters.showOnlySelected}
                onChange={(e) => setFilters(prev => ({ ...prev, showOnlySelected: e.target.checked }))}
                className="rounded"
              />
              Solo mostrar seleccionados
            </label>
          </div>

          {/* Info de selección */}
          {(selectedRegion || selectedComuna) && (
            <div className="text-sm text-gray-700 bg-blue-100 px-4 py-2 rounded-lg border border-blue-200">
              {selectedRegion && <span className="font-medium">Región: {selectedRegion}</span>}
              {selectedRegion && selectedComuna && <span className="mx-2 text-blue-400">|</span>}
              {selectedComuna && <span className="font-medium">Comuna: {selectedComuna}</span>}
            </div>
          )}
        </div>

        {/* Map Container */}
        <div className="flex-1 relative">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-black text-lg">Cargando datos del mapa...</div>
            </div>
          ) : (
            <div className="h-full relative">
              <MapContainer
                center={[-33.4489, -70.6693]}
                zoom={6}
                style={{ height: '100%', width: '100%' }}
                className="rounded-b-lg shadow-inner"
              >
                <TileLayer
                  key={mapType}
                  url={mapTypes[mapType].url}
                  attribution={mapTypes[mapType].attribution}
                  subdomains={mapType === 'watercolor' ? ['a', 'b', 'c', 'd'] : ['a', 'b', 'c']}
                />
                
                <MapController region={selectedRegion} comuna={selectedComuna} />
                
                {mapElements}
              </MapContainer>

              {/* Leyenda */}
              <div className="absolute bottom-4 left-4 bg-white bg-opacity-95 backdrop-blur-sm p-4 rounded-xl shadow-2xl max-w-xs border border-gray-200 z-[1000]">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-3 h-3 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full"></div>
                  <h4 className="font-bold text-gray-800 text-sm">
                    {selectedLayer === 'zones' ? 'Zonas por Porcentaje' : 'Tipos de Validación'}
                  </h4>
                </div>
                <div className="space-y-2">
                  {legend.map((item, index) => (
                    <div key={index} className="flex items-center gap-2 group hover:bg-gray-50 p-1 rounded transition-colors">
                      <div 
                        className="w-4 h-4 rounded-full border-2 border-white shadow-sm" 
                        style={{ backgroundColor: item.color }}
                      ></div>
                      <span className="text-sm text-gray-700 flex-1">{item.label}</span>
                      <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full font-medium">{item.count}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Total comunas:</span>
                    <span className="text-sm font-bold text-blue-600">{filteredData.length}</span>
                  </div>
                </div>
              </div>

              {/* Indicador de tipo de mapa */}
              <div className="absolute top-4 right-4 bg-white bg-opacity-90 backdrop-blur-sm px-3 py-2 rounded-lg shadow-lg border border-gray-200 z-[1000]">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-xs font-medium text-gray-700">{mapTypes[mapType].name}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MapaInteligente;