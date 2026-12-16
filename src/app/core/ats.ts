import { Injectable } from '@angular/core';
import { AREAS } from './config';
import { AtsCriterion, AtsResult } from './models';

/**
 * Auditor ATS: extrae el texto del CV en el navegador y lo puntúa con reglas fijas
 * (mismo CV = mismo puntaje). Rúbrica de 90 puntos en 8 criterios.
 */
@Injectable({ providedIn: 'root' })
export class AtsService {
  async extract(file: File): Promise<{ text: string; pages: number }> {
    const name = file.name.toLowerCase();
    if (name.endsWith('.pdf')) return this.fromPdf(file);
    if (name.endsWith('.docx')) return this.fromDocx(file);
    throw new Error('Formato no soportado. Sube un PDF o DOCX.');
  }

  private async fromPdf(file: File) {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', document.baseURI).href;
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const lines: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      let line = '';
      for (const item of content.items as any[]) {
        line += item.str;
        if (item.hasEOL) {
          lines.push(line);
          line = '';
        } else line += ' ';
      }
      if (line.trim()) lines.push(line);
    }
    return { text: lines.join('\n'), pages: doc.numPages };
  }

  private async fromDocx(file: File) {
    const mod: any = await import('mammoth/mammoth.browser.js');
    const mammoth = mod.default ?? mod;
    const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    const words = value.split(/\s+/).filter(Boolean).length;
    return { text: value as string, pages: Math.max(1, Math.ceil(words / 450)) };
  }

  evaluate(text: string, pages: number, area: string, fileName: string): AtsResult {
    const raw = text.replace(/\r/g, '');
    const t = raw.toLowerCase();
    const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
    const words = t.split(/\s+/).filter(Boolean).length;
    const has = (re: RegExp) => re.test(t);
    const count = (list: string[]) => list.filter((w) => t.includes(w)).length;
    const crit = (key: string, label: string, max: number): AtsCriterion => ({ key, label, max, score: 0, good: [], fix: [] });
    const add = (c: AtsCriterion, ok: boolean, pts: number, good: string, fix: string) => {
      if (ok) {
        c.score += pts;
        c.good.push(good);
      } else c.fix.push(fix);
    };

    // 1. Datos de contacto (10)
    const contact = crit('contacto', 'Datos de contacto', 10);
    add(contact, has(/[\w.+-]+@[\w-]+\.[\w.]+/), 4, 'Correo electrónico detectado.', 'Agrega un correo profesional visible (nombre.apellido@...).');
    add(contact, has(/(\+?58[\s-]?)?\(?0?4\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}|\+?\d[\d\s().-]{8,}\d/), 3, 'Teléfono detectado.', 'Incluye un teléfono con código de área (ej. 0412-123-4567).');
    add(contact, has(/linkedin\.com|github\.com|behance|portafolio|portfolio|https?:\/\//), 3, 'Enlace a LinkedIn o portafolio.', 'Agrega tu enlace de LinkedIn o portafolio.');

    // 2. Estructura y secciones (15)
    const structure = crit('estructura', 'Estructura y secciones', 15);
    const sections: [string, RegExp][] = [
      ['Perfil', /^(perfil|resumen|sobre m[ií]|extracto|objetivo)/],
      ['Experiencia', /^(experiencia|historial laboral|trayectoria)/],
      ['Formación', /^(formaci[oó]n|educaci[oó]n|estudios)/],
      ['Habilidades', /^(habilidades|competencias|aptitudes|skills|conocimientos)/],
      ['Idiomas / Certificaciones', /^(idiomas|certificaciones|cursos)/],
    ];
    const heads = lines.filter((l) => l.length < 40).map((l) => l.toLowerCase());
    const found = sections.filter(([, re]) => heads.some((h) => re.test(h)));
    structure.score = found.length * 3;
    if (found.length) structure.good.push(`Encabezados estándar encontrados: ${found.map(([n]) => n).join(', ')}.`);
    const missing = sections.filter((s) => !found.includes(s)).map(([n]) => n);
    if (missing.length) structure.fix.push(`Faltan encabezados que los ATS buscan: ${missing.join(', ')}.`);

    // 3. Perfil profesional (10)
    const profile = crit('perfil', 'Perfil profesional', 10);
    const pIdx = lines.findIndex((l) => sections[0][1].test(l.toLowerCase()) && l.length < 40);
    const pText = pIdx >= 0 ? lines.slice(pIdx + 1, pIdx + 6).join(' ') : '';
    const pWords = pText.split(/\s+/).filter(Boolean).length;
    add(profile, pIdx >= 0, 4, 'Tiene sección de perfil.', 'Agrega un "Perfil profesional" de 3-4 líneas al inicio.');
    add(profile, pWords >= 30 && pWords <= 130, 4, 'Resumen con extensión adecuada.', 'El resumen debe tener entre 30 y 100 palabras.');
    add(profile, /\d+\s*(\+\s*)?años|especialista|orientad[oa]|experiencia en/i.test(pText), 2, 'Propuesta de valor clara.', 'Menciona tus años de experiencia y en qué eres especialista.');

    // 4. Experiencia laboral (15)
    const exp = crit('experiencia', 'Experiencia laboral', 15);
    const dates = (t.match(/(19|20)\d{2}|actualidad|presente|actual/g) ?? []).length;
    add(exp, dates >= 4, 5, 'Fechas de empleo coherentes.', 'Indica fecha de inicio y fin de cada empleo (ej. 03/2021 – Actualidad).');
    const verbs = ['lideré', 'gestioné', 'desarrollé', 'implementé', 'coordiné', 'logré', 'aumenté', 'reduje', 'optimicé', 'supervisé', 'diseñé', 'negocié', 'creé', 'mejoré', 'atendí', 'administré', 'capacité', 'organicé', 'vendí', 'resolví'];
    const v = count(verbs);
    exp.score += Math.min(5, v);
    (v >= 3 ? exp.good : exp.fix).push(v >= 3 ? `${v} verbos de acción detectados.` : 'Usa verbos de acción en pasado: lideré, logré, aumenté, implementé.');
    const metrics = (t.match(/\d+\s?%|\$\s?\d|\d+\s?(clientes|ventas|personas|usuarios|proyectos|tiendas|empleados)/g) ?? []).length;
    exp.score += Math.min(5, metrics * 2);
    (metrics >= 2 ? exp.good : exp.fix).push(metrics >= 2 ? 'Logros cuantificados con cifras.' : 'Cuantifica logros: "aumenté ventas 20%", "atendí 50 clientes diarios".');

    // 5. Formación y certificaciones (10)
    const edu = crit('formacion', 'Formación y certificaciones', 10);
    add(edu, has(/universidad|licenciad|ingenier|t\.?s\.?u|t[ée]cnico superior|bachiller|instituto|magister|maestr[ií]a/), 6, 'Estudios académicos identificados.', 'Indica tu título, institución y año de egreso.');
    add(edu, has(/curso|certificad|diplomado|taller|certificaci[oó]n/), 4, 'Cursos o certificaciones complementarias.', 'Agrega cursos o certificaciones relevantes (aunque sean online).');

    // 6. Habilidades y competencias (10)
    const skills = crit('habilidades', 'Habilidades y competencias', 10);
    add(skills, found.some(([n]) => n === 'Habilidades'), 3, 'Sección de habilidades presente.', 'Crea una sección "Habilidades" con una lista concreta.');
    const hard = ['excel', 'word', 'office', 'sap', 'crm', 'canva', 'photoshop', 'autocad', 'sql', 'python', 'javascript', 'inglés', 'power bi', 'google sheets', 'punto de venta', 'saint', 'profit', 'galac', 'redes sociales', 'licencia'];
    const h = count(hard);
    skills.score += Math.min(7, h * 2);
    (h >= 3 ? skills.good : skills.fix).push(h >= 3 ? `${h} herramientas técnicas concretas.` : 'Nombra herramientas concretas (Excel, CRM, Canva, Saint...) en lugar de "proactivo".');

    // 7. Palabras clave del área (10)
    const kw = crit('keywords', 'Palabras clave profesionales', 10);
    const terms = AREAS[area] ?? [];
    const hits = terms.filter((w) => t.includes(w));
    kw.score = terms.length ? Math.min(10, Math.round((hits.length / Math.min(8, terms.length)) * 10)) : 0;
    if (hits.length) kw.good.push(`Coinciden con "${area}": ${hits.slice(0, 6).join(', ')}.`);
    const miss = terms.filter((w) => !hits.includes(w)).slice(0, 5);
    if (kw.score < 10) kw.fix.push(`Términos que buscan las empresas de ${area}: ${miss.join(', ')}.`);

    // 8. Legibilidad y extensión (10)
    const read = crit('legibilidad', 'Legibilidad y extensión', 10);
    add(read, pages >= 1 && pages <= 2, 4, `Extensión ideal (${pages} página${pages > 1 ? 's' : ''}).`, `Tu CV tiene ${pages} páginas: resúmelo a 1-2.`);
    add(read, words >= 250 && words <= 1000, 3, `${words} palabras: densidad adecuada.`, words < 250 ? 'Muy poco texto: el ATS no encuentra suficiente información (o el CV es una imagen).' : 'Demasiado texto: prioriza lo relevante.');
    const avgLine = lines.length ? lines.reduce((s, l) => s + l.length, 0) / lines.length : 0;
    add(read, words > 80 && avgLine > 18, 3, 'Texto legible por robots, sin columnas rotas.', 'Evita tablas, columnas y texto dentro de imágenes: el ATS lo lee desordenado.');

    const criteria = [contact, structure, profile, exp, edu, skills, kw, read];
    criteria.forEach((c) => (c.score = Math.min(c.max, c.score)));
    return {
      total: criteria.reduce((s, c) => s + c.score, 0), max: 90, criteria, fileName, words, pages, area, at: new Date().toISOString(),
    };
  }
}

export const SAMPLE_CV = `María Fernanda Rojas
Caracas, Venezuela · mfrojas@gmail.com · 0412-555-1020

PERFIL
Ejecutiva de ventas proactiva y responsable, con ganas de crecer en una empresa sólida.

EXPERIENCIA
Vendedora - Tienda El Sol
2021 - Actualidad
Atención a clientes en tienda, manejo de caja y apoyo en inventario.
Asesora comercial - Distribuidora Caribe
2019 - 2021
Visitas a clientes y toma de pedidos. Cumplimiento de metas.

EDUCACIÓN
Bachiller en Ciencias - U.E. Andrés Bello, 2018

HABILIDADES
Trabajo en equipo, comunicación, Excel básico.`;
