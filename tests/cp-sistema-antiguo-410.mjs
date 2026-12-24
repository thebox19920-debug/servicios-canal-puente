import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// Cada pieza del sistema antiguo se cierra en su PROPIA entrada con 410,
// para que ningún cambio de orden del router la reactive en silencio.
const memberships = read('worker/memberships.mjs');
const iM = memberships.indexOf('async function memberApi');
assert.ok(iM >= 0 && memberships.slice(iM, iM + 600).includes('410'), 'memberApi cierra 410 en su entrada');
assert.match(memberships, /suscripciones todavía no están conectadas/);

const paypal = read('worker/paypal.mjs');
const iP = paypal.indexOf('export async function paymentApi');
assert.ok(iP >= 0 && paypal.slice(iP, iP + 600).includes('410'), 'paymentApi cierra 410 en su entrada');
assert.match(paypal, /Los pagos todavía no están conectados/);

const portal = read('worker/portal.mjs');
const iPo = portal.indexOf('async function portalApi');
assert.ok(iPo >= 0 && portal.slice(iPo, iPo + 600).includes('410'), 'portalApi cierra 410 en su entrada');
assert.match(portal, /Sistema antiguo cerrado\. Usa tu cuenta Canal Puente/);

const marketplace = read('worker/marketplace.mjs');
const iMk = marketplace.indexOf('async function marketApi');
assert.ok(iMk >= 0 && marketplace.slice(iMk, iMk + 600).includes('410'), 'marketApi sigue cerrada 410 en su entrada');

const agenda = read('worker/agenda.mjs');
assert.match(agenda, /410/);

console.log('cp-sistema-antiguo-410 OK');
