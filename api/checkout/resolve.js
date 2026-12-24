// Ruta antigua cerrada (auditoria 2026-12-24): el modelo viejo de venta
// directa publicaba reglas de custodia sin custodia activa. Circuito unico:
// tu cuenta Canal Puente.
export default function handler(req, res) {
  res.statusCode = 410;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ error: 'Ruta antigua cerrada. Usa tu cuenta Canal Puente: una sola fuente de verdad.' }));
}
