// src/lib/rutUtils.js

// Limpia y formatea el RUT mientras el usuario escribe (sin puntos, con guion)
export const formatRut = (rut) => {
  let cleanRut = rut.replace(/[^0-9kK]/g, '').toUpperCase();
  if (cleanRut.length <= 1) {
    return cleanRut;
  }
  let body = cleanRut.slice(0, -1);
  let dv = cleanRut.slice(-1);
  return `${body}-${dv}`;
};

// ✅ FUNCIÓN DE VALIDACIÓN CORREGIDA Y ROBUSTA
export const validateRut = (rutCompleto) => {
  if (!rutCompleto || typeof rutCompleto !== 'string') {
    return false;
  }
  
  const cleanRut = rutCompleto.replace(/[^0-9kK]/g, '').toUpperCase();
  
  if (cleanRut.length < 2) {
    return false;
  }

  const body = cleanRut.slice(0, -1);
  const dv = cleanRut.slice(-1);

  let suma = 0;
  let multiplo = 2;

  for (let i = body.length - 1; i >= 0; i--) {
    suma += parseInt(body.charAt(i), 10) * multiplo;
    if (multiplo < 7) {
      multiplo++;
    } else {
      multiplo = 2;
    }
  }

  const dvEsperado = 11 - (suma % 11);
  const dvFinal = (dvEsperado === 11) ? '0' : (dvEsperado === 10) ? 'K' : dvEsperado.toString();

  return dv === dvFinal;
};