// Tarjeta Canal Puente: QR real y código de visita que rota.
// Cada titular tiene su identificador único y su semilla propia; el código
// de visita cambia cada 60 segundos y caduca. En producción la semilla vive
// en el servidor de Canal Puente y el código llega también al móvil del
// paciente en cada visita; aquí es la cuenta de prueba.
(function () {
  var VENTANA = 60; // segundos de validez de cada código
  var TITULAR = {
    id: 'CP-TIT-0001', // único por usuario
    semilla: 'canal-puente-prueba-titular-0001-7f3a'
  };
  function hash(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  function ventanaActual() { return Math.floor(Date.now() / 1000 / VENTANA); }
  function codigoEn(ventana) {
    var n = hash(TITULAR.semilla + '|' + TITULAR.id + '|' + ventana) % 1000000;
    return ('000000' + n).slice(-6);
  }
  window.CPTarjeta = {
    id: TITULAR.id,
    ventanaSegundos: VENTANA,
    codigoActual: function () { return codigoEn(ventanaActual()); },
    segundosRestantes: function () {
      return VENTANA - Math.floor(Date.now() / 1000) % VENTANA;
    },
    // Lo que lleva dentro el QR: tarjeta única + código de esta visita + caducidad
    contenidoQR: function () {
      var caduca = (ventanaActual() + 1) * VENTANA;
      return 'CANALPUENTE:TARJETA:' + TITULAR.id +
        ':VISITA:' + codigoEn(ventanaActual()) + ':CADUCA:' + caduca;
    },
    // Válido el código de ahora y el de la ventana anterior (margen al escanear);
    // un código caducado de antes ya no abre nada. Acepta también el texto
    // completo del QR escaneado.
    valido: function (entrada) {
      var texto = String(entrada || '').trim().toUpperCase();
      var m = texto.match(/VISITA:(\d{6})/);
      var codigo = m ? m[1] : texto.replace(/\D/g, '');
      if (!/^\d{6}$/.test(codigo)) return false;
      var v = ventanaActual();
      return codigo === codigoEn(v) || codigo === codigoEn(v - 1);
    }
  };
})();
