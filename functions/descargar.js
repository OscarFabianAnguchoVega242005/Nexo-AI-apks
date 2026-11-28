// GET /descargar: entrega el APK de la última release desde el propio dominio.
//
// Si el botón enlaza a otro dominio (github.com → release-assets...), algunos
// navegadores de Android lo abren como navegación en lugar de descarga. Desde
// el mismo origen y con Content-Disposition + Content-Length, Android usa su
// gestor de descargas: notificación con progreso y tocar para instalar.
// El archivo se retransmite tal cual (no se guarda ni se modifica aquí).
const UPSTREAM =
  'https://github.com/OscarFabianAnguchoVega242005/Nexo-AI-apks/releases/latest/download/NexoAI.apk';

const PASS_THROUGH = ['content-length', 'content-range', 'etag', 'last-modified'];

export async function onRequest({ request }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Método no permitido', { status: 405, headers: { allow: 'GET, HEAD' } });
  }

  // Reenviar Range permite al gestor de descargas reanudar si se corta la red.
  const upstreamHeaders = {};
  const range = request.headers.get('range');
  if (range && /^bytes=\d*-\d*$/.test(range)) upstreamHeaders.range = range;

  let upstream;
  try {
    upstream = await fetch(UPSTREAM, { method: request.method, headers: upstreamHeaders, redirect: 'follow' });
  } catch {
    upstream = null;
  }
  if (!upstream || (upstream.status !== 200 && upstream.status !== 206)) {
    return new Response('El APK no está disponible en este momento. Inténtalo de nuevo en unos minutos.', {
      status: 502,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  const headers = new Headers({
    'content-type': 'application/vnd.android.package-archive',
    'content-disposition': 'attachment; filename="NexoAI.apk"',
    'accept-ranges': 'bytes',
    'cache-control': 'no-cache',
    'x-content-type-options': 'nosniff',
  });
  for (const name of PASS_THROUGH) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: upstream.status, headers });
}
