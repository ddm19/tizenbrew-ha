var http = require('http');
var url = require('url');

var PORT = 8091;
var PERMITIDAS = ['192.168.1.236', '127.0.0.1'];
var OPERACIONES = {
  eden: 'http://samsung.com/appcontrol/operation/eden_resume',
  defecto: 'http://tizen.org/appcontrol/operation/default'
};
var primeId = null;

function buscarPrime(cb) {
  if (primeId) return cb(primeId);
  tizen.application.getAppsInfo(function (apps) {
    for (var i = 0; i < apps.length; i++) {
      if (/prime\s*video/i.test(apps[i].name)) { primeId = apps[i].id; break; }
    }
    cb(primeId);
  }, function () { cb(null); });
}

function responder(res, codigo, datos) {
  res.writeHead(codigo, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(datos));
}

function abrirPrime(gti, op, res) {
  buscarPrime(function (id) {
    if (!id) return responder(res, 500, { ok: false, error: 'Prime Video no encontrado' });
    try {
      var control = new tizen.ApplicationControl(OPERACIONES[op] || OPERACIONES.eden, null, null, null, [
        new tizen.ApplicationControlData('PAYLOAD', [JSON.stringify({ values: gti })])
      ]);
      tizen.application.launchAppControl(control, id,
        function () { responder(res, 200, { ok: true, app: id, gti: gti, op: op }); },
        function (e) { responder(res, 500, { ok: false, app: id, error: e.name + ': ' + e.message }); });
    } catch (e) {
      responder(res, 500, { ok: false, error: String(e) });
    }
  });
}

var servidor = http.createServer(function (req, res) {
  var ip = String(req.socket.remoteAddress || '').replace('::ffff:', '');
  if (PERMITIDAS.indexOf(ip) < 0) return responder(res, 403, { ok: false });
  var u = url.parse(req.url, true);
  if (u.pathname === '/estado') {
    return buscarPrime(function (id) { responder(res, 200, { ok: true, prime: id }); });
  }
  if (u.pathname === '/prime') {
    var gti = String(u.query.gti || '');
    if (!/^amzn1\.dv\.gti\.[0-9a-f-]{36}$/.test(gti)) return responder(res, 400, { ok: false, error: 'gti no válido' });
    return abrirPrime(gti, String(u.query.op || 'eden'), res);
  }
  responder(res, 404, { ok: false });
});
servidor.on('error', function () {});
servidor.listen(PORT, '0.0.0.0');
