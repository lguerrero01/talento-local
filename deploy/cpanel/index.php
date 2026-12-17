<?php
// Sirve la app Angular con el título, la descripción y la vista previa (Open Graph) de cada página.
// WhatsApp, Facebook y los buscadores leen estas etiquetas sin ejecutar JavaScript.
require __DIR__ . '/seo.php';

$path = trim(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), '/');
// Sin coincidencia quedan el título y la descripción de index.html. Los títulos repiten los de Angular (app.routes.ts, jobs.ts, job-detail.ts).
$title = $desc = null;

$static = [
  'ats' => ['Auditor ATS · Talento Local', 'Sube tu CV y descubre en segundos si pasa los filtros automáticos de las empresas.'],
  'planes' => ['Planes · Talento Local', 'Planes para candidatos y empresas. Paga con Pago Móvil.'],
];

if (isset($static[$path])) {
  [$title, $desc] = $static[$path];
} elseif (preg_match('#^empleos/([0-9a-f-]{36})$#', $path, $m)) {
  // RLS solo deja ver al anónimo las vacantes activas y vigentes.
  $v = sb("vacancies?select=title,city,company_name,salary_min,salary_max,description&id=eq.$m[1]")[0] ?? null;
  if ($v) {
    // Mismo formato que salary() en src/app/shared/ui.ts.
    $salary = $v['salary_min'] ? '$' . $v['salary_min'] . ($v['salary_max'] ? ' – $' . $v['salary_max'] : '') . ' / mes' : 'Salario a convenir';
    $title = "$v[title] en $v[city] · Talento Local";
    $desc = "$v[company_name] · $salary. " . mb_strimwidth($v['description'], 0, 160, '…', 'UTF-8');
  }
} elseif (preg_match('#^(?:empleos|trabajo/([a-z0-9-]+)(?:/([a-z0-9-]+))?)$#', $path, $m)) {
  $places = places();
  $city = from_slug($places['cities'], $m[1] ?? null);
  $area = $city ? from_slug(array_keys($places['areas']), $m[2] ?? null) : '';
  $what = ($area ? "Empleos de $area" : 'Empleos') . ' en ' . ($city ?: 'Venezuela');
  $title = "$what · Talento Local";
  $desc = "$what. Postúlate gratis y mide tu CV con el auditor ATS.";
}

$e = fn(string $s) => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
$url = site() . '/' . $path;
$html = file_get_contents(__DIR__ . '/index.html');
if ($title) {
  $html = preg_replace('#<title>.*?</title>#s', '<title>' . $e($title) . '</title>', $html, 1);
  $html = preg_replace('#<meta name="description"[^>]*>#', '<meta name="description" content="' . $e($desc) . '">', $html, 1);
}
preg_match('#<title>(.*?)</title>#s', $html, $t);
preg_match('#<meta name="description" content="([^"]*)"#', $html, $d);
$tags = <<<HTML
  <link rel="canonical" href="{$e($url)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Talento Local">
  <meta property="og:locale" content="es_VE">
  <meta property="og:title" content="{$t[1]}">
  <meta property="og:description" content="{$d[1]}">
  <meta property="og:url" content="{$e($url)}">
  <meta property="og:image" content="{$e(site())}/og.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">

HTML;

$html = str_replace('</head>', $tags . '</head>', $html);

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
echo $html;
