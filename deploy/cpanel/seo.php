<?php
// Helpers compartidos por index.php y sitemap.php.


/** Consulta la API REST de Supabase como visitante anónimo. [] si falla. */
function sb(string $query): array {
  // El mismo proyecto que usa la app (src/app/core/supabase.json). La clave publicable es pública: la seguridad la da RLS.
  $sb = json_decode(file_get_contents(__DIR__ . '/supabase.json'), true);
  $ch = curl_init($sb['url'] . '/rest/v1/' . $query);
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 1,
    CURLOPT_TIMEOUT => 3,
    CURLOPT_HTTPHEADER => ['apikey: ' . $sb['key']],
  ]);
  $body = curl_exec($ch);
  curl_close($ch);
  return json_decode($body ?: '[]', true) ?: [];
}

/** Ciudades y áreas: la misma lista que usa la app. */
function places(): array {
  return json_decode(file_get_contents(__DIR__ . '/places.json'), true);
}

/** Mismo resultado que slug() en src/app/shared/ui.ts (ui.spec.ts revisa que alcancen las letras de este mapa). */
function slug(string $s): string {
  $s = strtr(mb_strtolower($s, 'UTF-8'), ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n']);
  return trim(preg_replace('/[^a-z0-9]+/', '-', $s), '-');
}

function from_slug(array $list, ?string $s): string {
  foreach ($list as $x) if (slug($x) === $s) return $x;
  return '';
}

function site(): string {
  return 'https://' . $_SERVER['HTTP_HOST'];
}
