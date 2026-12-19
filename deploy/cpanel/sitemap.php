<?php
// sitemap.xml: páginas fijas, una por ciudad, ciudad+área con vacantes, y cada vacante activa.
require __DIR__ . '/seo.php';

$site = site();
$places = places();
$urls = ["$site/", "$site/empleos", "$site/ats", "$site/planes"];
foreach ($places['cities'] as $c) $urls[] = "$site/trabajo/" . slug($c);

$vacancies = sb('vacancies?select=id,city,area&order=created_at.desc');
$combos = [];
foreach ($vacancies as $v) {
  // Solo las ciudades de la lista tienen ruta /trabajo/ (las de otros países van por /empleos?city=).
  if (in_array($v['city'], $places['cities'], true)) $combos["$site/trabajo/" . slug($v['city']) . '/' . slug($v['area'])] = true;
  $urls[] = "$site/empleos/$v[id]";
}
$urls = array_merge($urls, array_keys($combos));

header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=3600');
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', "\n";
foreach ($urls as $u) echo '  <url><loc>', htmlspecialchars($u, ENT_XML1), '</loc></url>', "\n";
echo '</urlset>', "\n";
