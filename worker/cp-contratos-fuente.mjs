// ÚNICA FUENTE de contratos Canal Puente (servidor y web).
// La vista web web/assets/cp-contratos-fuente.js se genera desde aquí con
// scripts/generar-contratos-web.mjs y una prueba exige que coincidan.
// Borrador pendiente de revisión legal por sector y de precios aprobados
// por la fundadora: no anuncia custodia activa ni verificación profesional.
const base=(sectorNombre,objeto,comprobaciones,especial)=>`CANAL PUENTE · Plataforma integral de servicios
BORRADOR PENDIENTE DE REVISIÓN LEGAL · NO FIRMAR COMO DEFINITIVO

CONTRATO MARCO DE COLABORACIÓN · ${sectorNombre}

En Barcelona, a {{day}} de {{month}} de {{year}}

REUNIDOS
De una parte, Dña. [Nombre y Apellidos de la Fundadora], en nombre de Canal Puente, plataforma integral de servicios (en adelante, «Canal Puente»), correo [Email oficial].
De otra parte, D./Dña. {{name}}, en calidad de {{profession}}, en representación de {{business}}, NIF/CIF {{businessTaxId}}, domicilio profesional {{businessAddress}}, acreditación declarada {{credentials}} (en adelante, «el Especialista»).
La identidad completa no se guarda en texto plano en la plataforma: solo tipo de documento y terminación, hasta que un proveedor profesional de identidad esté contratado y activado.

ACUERDAN
PRIMERA. OBJETO
${objeto} El Especialista prestará el servicio presencial pactado conforme a su cualificación, a la normativa de su sector y al precio cerrado aceptado antes del match.

SEGUNDA. CERO COMISIONES
Canal Puente no cobra comisión por cliente, por paciente ni por servicio. Su modelo es suscripción clara. Ninguna cláusula de este borrador crea porcentaje sobre el precio del servicio.

TERCERA. CUSTODIA SOLO CON PROVEEDOR AUTORIZADO
La custodia de fondos solo funcionará cuando un proveedor de pagos autorizado esté contratado y activado, con revisión legal previa. Hasta entonces no hay custodia real activa y no debe cobrarse dinero de clientes anunciándola. Cuando se active: el Titular pagará antes de abrir el espacio compartido, el dinero quedará retenido y no se liberará hasta terminar el servicio completo y cumplir la garantía pactada. Nunca se liberará por fases y no existe precio de salida para llevarse al cliente fuera de Canal Puente.

CUARTA. MATCH, IDENTIDAD PROTEGIDA Y ESPACIO COMPARTIDO
Nadie hace match sin pagar cuando la custodia esté activa. Antes del pago retenido no se revelan nombre completo, contacto ni datos sensibles. Tras el pago se abre el espacio compartido del expediente: presupuesto, citas, documentos y mensajes vigilados. Sacar al cliente fuera para evitar las normas puede suponer expulsión del ecosistema si se confirma con pruebas.

QUINTA. COMPROBACIONES Y LÍMITES
${comprobaciones} Canal Puente revisa documentos en Administración mientras no haya proveedor profesional de identidad; esa revisión no equivale a verificación profesional de identidad ni garantiza autenticidad. Nadie publica fuera hasta ser aceptado por Administración.

SEXTA. INCIDENCIAS Y MEDIACIÓN
Canal Puente no es aseguradora ni cubre incidencias con sus beneficios. Si hay incidencia, el dinero retenido no se libera mientras se media con pruebas. Sin acuerdo, Canal Puente decide según lo justo con las pruebas aportadas. La segunda opinión la paga la parte culpable.

SÉPTIMA. GARANTÍAS
Servicios cortos: cuando la custodia esté activa, la liberación podrá hacerse a partir de las 48 horas desde la finalización, solo si el Titular lo confirma, no hay incidencias abiertas y se han cumplido las comprobaciones pactadas. El paso del tiempo o el silencio nunca liberan el dinero por sí solos. Servicios largos: ni un euro hasta terminar y probar el resultado durante el plazo pactado, mínimo un mes en tratamientos largos tipo implante. Garantía del servicio: la pactada por escrito, orientativamente de 1 a 2 años según sector, pendiente de revisión legal.

OCTAVA. PRECIOS Y SUSCRIPCIONES
Los precios de suscripción y de servicios del Anexo I son orientativos y están en revisión; no se cobran hasta aprobación expresa de la fundadora y publicación clara. El precio de cada servicio será cerrado antes del match y no cambiará salvo acuerdo escrito dentro del espacio compartido.

NOVENA. DATOS Y CONFIDENCIALIDAD
Cada parte tratará los datos solo para prestar el servicio y cumplir la ley. Datos de salud, si los hubiera, exigen medidas reforzadas y revisión legal específica antes de operar con datos reales. Los documentos de identidad no circularán por WhatsApp ni correo.

DÉCIMA. NORMAS DEL SECTOR
${especial}

ANEXO I. CATÁLOGO Y PRECIOS ORIENTATIVOS EN REVISIÓN
[Especificar servicio] · [Precio cerrado orientativo, sin cobrar hasta aprobación]
Suscripción: precio orientativo en revisión, sin ok de la fundadora todavía. Cero comisiones por cliente.

Y en prueba de conformidad, ambas partes firman cuando este borrador pase revisión legal y aprobación expresa.

POR CANAL PUENTE: Fdo. [Nombre Fundadora]
POR EL ESPECIALISTA: Fdo. {{name}}`;
const templates={
 sanidad:{version:'cp-borrador-1',name:'Sanidad',text:base('SANIDAD','Canal Puente conecta a quien busca atención sanitaria privada con especialistas aceptados por Administración.','Titulación, colegiación cuando sea exigida, autorización del centro y seguro profesional deben constar antes de aceptar al Especialista.','Consentimiento clínico a cargo del centro. No prometer ausencia de complicaciones ni garantía absoluta. Revisar ética y normativa sanitaria antes de operar.')},
 administrativo:{version:'cp-borrador-1',name:'Trámites y documentación',text:base('TRÁMITES Y DOCUMENTACIÓN','Canal Puente conecta a quien necesita apoyo documental con especialistas aceptados por Administración.','Identidad, cualificación y habilitación cuando la actuación sea reservada a un profesional.','Separar honorarios, tasas oficiales y gastos. No garantizar concesiones administrativas.')},
 bienestar:{version:'cp-borrador-1',name:'Bienestar emocional',text:base('BIENESTAR EMOCIONAL','Canal Puente conecta a quien busca acompañamiento de bienestar con especialistas aceptados por Administración.','Identidad, formación, autorizaciones y seguro exigibles a la actividad.','No atribuir carácter sanitario a actividades que no lo tengan. Delimitar funciones y cancelaciones.')},
 academia:{version:'cp-borrador-1',name:'Academia',text:base('ACADEMIA','Canal Puente conecta a quien busca formación con especialistas aceptados por Administración.','Identidad, titulación y requisitos exigibles a la actividad y al alumnado.','No anunciar títulos oficiales sin habilitación. Definir horas, modalidad y cancelaciones.')}
};

const cpContratosVersion='cp-borrador-1';
function cpContratoTexto(sector){const t=templates[sector];return t?t.text:null;}
export {templates as cpContratosTemplates,cpContratosVersion,cpContratoTexto};
