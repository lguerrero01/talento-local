// Edge Function send-push. Desplegar con "Verify JWT" apagado.
// GET: devuelve la clave pública VAPID (la app la usa para suscribir el navegador).
// POST: manda por Web Push los avisos (tabla notifications) ya visibles y no enviados. Lo llama la base
//   (push_dispatch) con el encabezado x-push-secret; el secreto vive en Vault y se compara vía public.push_secret().
// Las claves VAPID se generan solas la primera vez y quedan en push_keys (solo la service role las lee):
// no hay secretos que copiar a mano.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type Keys = { public_key: string; private_key: string };
let keys: Keys | undefined;

/** Lee las claves VAPID; si aún no hay, las crea (ignoreDuplicates: si dos llamadas compiten, gana la primera). */
async function vapid(): Promise<Keys> {
  if (keys) return keys;
  const read = () => db.from('push_keys').select('public_key, private_key').eq('id', 1).maybeSingle<Keys>();
  let { data, error } = await read();
  if (!data && !error) {
    const k = webpush.generateVAPIDKeys();
    ({ error } = await db.from('push_keys').upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { ignoreDuplicates: true }));
    if (!error) ({ data, error } = await read());
  }
  if (!data) throw new Error(`No se pudieron leer las claves VAPID: ${error?.message}`);
  webpush.setVapidDetails('https://empleatedigital.com', data.public_key, data.private_key);
  return (keys = data);
}

Deno.serve(async (req) => {
  try {
    return await handle(req);
  } catch (e) {
    console.error(e);
    return new Response(String((e as Error).message ?? e), { status: 500, headers: cors });
  }
});

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method === 'GET') return Response.json({ publicKey: (await vapid()).public_key }, { headers: cors });

  const [{ data: secret }] = await Promise.all([db.rpc('push_secret'), vapid()]);
  if (!secret || req.headers.get('x-push-secret') !== secret) return new Response('forbidden', { status: 403 });

  // Se marcan antes de enviar: dos llamadas seguidas no mandan el mismo aviso dos veces.
  const { data: due, error } = await db
    .from('notifications')
    .update({ pushed_at: new Date().toISOString() })
    .is('pushed_at', null)
    .lte('visible_at', new Date().toISOString())
    .select('id, user_id, text, link')
    .limit(500);
  if (error) return new Response(error.message, { status: 500 });
  if (!due?.length) return Response.json({ sent: 0 });

  const { data: subs } = await db
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth, user_id')
    .in('user_id', [...new Set(due.map((n) => n.user_id))]);

  const byUser = Map.groupBy(subs ?? [], (s) => s.user_id);
  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    due.flatMap((n) =>
      (byUser.get(n.user_id) ?? []).map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ title: 'Empleate Digital', body: n.text, url: n.link, tag: n.id }),
            { TTL: 60 * 60 * 24 },
          );
          sent++;
        } catch (e) {
          // 404/410: el navegador anuló la suscripción.
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) gone.push(s.endpoint);
        }
      }),
    ),
  );
  if (gone.length) await db.from('push_subscriptions').delete().in('endpoint', gone);
  return Response.json({ sent, removed: gone.length });
}
