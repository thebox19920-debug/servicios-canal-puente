#!/usr/bin/env node
// Genera web/assets/cp-contratos-fuente.js desde la única fuente
// worker/cp-contratos-fuente.mjs. No editar la vista web a mano.
import fs from 'node:fs';
import { cpContratosTemplates, cpContratosVersion } from '../worker/cp-contratos-fuente.mjs';
const out = `(()=>{'use strict';
// GENERADO desde worker/cp-contratos-fuente.mjs (única fuente de contratos
// Canal Puente) con scripts/generar-contratos-web.mjs. No editar a mano.
// Borrador pendiente de revisión legal y de precios aprobados por la
// fundadora: no anuncia custodia activa ni verificación profesional.
const templates=${JSON.stringify(cpContratosTemplates)};
window.canalPuenteContratos={templates,version:${JSON.stringify(cpContratosVersion)},fuenteUnica:true};
window.lexpuenteOfficialContracts=templates; // compatibilidad interna; contenido Canal Puente
})();
`;
fs.writeFileSync(new URL('../web/assets/cp-contratos-fuente.js', import.meta.url), out);
console.log('web/assets/cp-contratos-fuente.js generado desde worker/cp-contratos-fuente.mjs');
