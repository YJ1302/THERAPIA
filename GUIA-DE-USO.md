# Guía de uso — CBDF + Formularios CIF

**Para fisioterapeutas, docentes y estudiantes que usan la herramienta por primera vez**

Esta es una reconstrucción independiente y offline de dos instrumentos:

1. **CBDF-1** — Clasificación Brasileña de Diagnósticos Fisioterapéuticos (COFFITO)
2. **Formularios de documentación de Core Sets de la CIF** (ICF Research Branch)

No sustituye a las plataformas oficiales. Su uso es **educativo y de demostración**.

---

## 1. Empezar en 30 segundos

1. Abre la aplicación (archivo `index.html` o la URL de Vercel).
2. En la esquina superior derecha elige el idioma de la **interfaz**:
   - **PT** → Portugués (por defecto)
   - **ES** → Español
   - **EN** → Inglés
3. El contenido clínico de la CBDF (títulos de códigos, status, qualificadores) permanece en portugués por decisión de diseño (es el texto normativo publicado por COFFITO). En esta versión se ha añadido traducción de los dominios **S** y **D**.

---

## 2. Montar un código CBDF (flujo principal)

### Paso a paso

| Paso | Qué haces | Qué aparece |
|------|-----------|-------------|
| 1 | Elige el **Dominio** | S = Salud/Riesgo · D = Deficiencia · M = Movilidad · P = Participación |
| 2 | Elige el **Código** (sistema orgánico) | Ej. D03 = Deficiencia Musculoesquelética |
| 3 | Elige el **Status** | Situación cinético-funcional (ej. Eutónica, Hipotónica…) |
| 4–7 | Responde los **4 bloques** de función | Cada uno aparece cuando contestas el anterior |
| 8 | Pulsa **Generar código CBDF** | Se muestra el código de 6 segmentos + descripción |

**Ejemplo de código resultante:**
```
D03.01.2.1.0.3
```

### Consejos prácticos

- Si te equivocas en un paso anterior, vuelve a elegirlo: el sistema limpia automáticamente todo lo que estaba debajo.
- Los **subqualificadores** (cuando aparecen) solo refinan la descripción. **No cambian el dígito** del código.
- Puedes acumular varios códigos del mismo paciente en el **Grupo de consulta** y luego exportarlos a CSV o imprimirlos.

---

## 3. Buscar en la clasificación

Ve a la pestaña **Buscar**.

- Escribe cualquier palabra o código (ej. `joelho`, `S03`, `respiratória`).
- No distingue mayúsculas ni acentos.
- Puedes filtrar por dominio con los chips superiores.
- Al hacer clic en **Abrir en el clasificador** se carga directamente ese código para continuar la codificación.

---

## 4. Calculadora de qualificadores

Botón flotante inferior derecho (**∑ Calculadora**).

Úsala cuando tienes una puntuación de un instrumento (Berg, MRC, EVA, etc.) y necesitas convertirla a la escala de la CIF (0–4).

1. Indica el valor **sin alteración** y el valor de **alteración completa**.
2. Elige la dirección:
   - **Indirecta** → cuanto más bajo el valor, peor (ej. Berg, MRC)
   - **Directa** → cuanto más alto el valor, peor (ej. escala de dolor)
3. Introduce el resultado obtenido.
4. La calculadora te sugiere el qualificador.

> **Importante:** es una ayuda de consistencia, no una equivalencia psicométrica validada.

---

## 5. Formularios CIF (Core Sets)

Ve a la pestaña **Formularios CIF**.

### Flujo de 3 pasos

1. **Elegir Core Sets**  
   Selecciona uno o varios (puedes combinarlos). Se recomienda añadir el **Conjunto Genérico**.

2. **Revisar categorías**  
   Puedes quitar categorías que no vayas a valorar o añadir otras del catálogo completo de la CIF.

3. **Rellenar el formulario**  
   - Funciones y estructuras del cuerpo → 1 calificación (0-4, 8, 9)
   - Actividades y Participación → **2 calificaciones** (Desempeño + Capacidad)
   - Factores ambientales → escala con signo (+ facilitador / − barrera)

Todo se **guarda automáticamente** en el navegador. Puedes exportar a CSV o imprimir.

> Los títulos de las categorías CIF aparecen en español (no existe edición oficial en portugués).

---

## 6. Qué se guarda y qué no

| Dato | Dónde se guarda | Se envía a algún servidor |
|------|-----------------|---------------------------|
| Códigos del grupo de consulta | Navegador (localStorage) | No |
| Respuestas del formulario CIF | Navegador (localStorage) | No |
| Idioma preferido | Navegador | No |
| Sugerencias del formulario “Colabora” | Navegador | No |

Nada sale de tu equipo. Si limpias los datos del sitio o usas modo privado, se pierde lo guardado.

---

## 7. Limitaciones importantes (léelas)

- **No es un instrumento certificado** ni sustituye a la plataforma oficial de COFFITO.
- El contenido clínico original está en **portugués**. Las traducciones (cuando existen) son de apoyo educativo.
- La calculadora de qualificadores es **interpretativa**, no validada psicométricamente.
- Los Core Sets de la CIF no incluyen las definiciones completas (Includes / Excludes). Consulta la CIF oficial si necesitas el alcance exacto de una categoría.
- No introduzcas datos identificables de pacientes en un navegador compartido.

---

## 8. Atajos rápidos

| Acción | Cómo |
|--------|------|
| Cambiar idioma | Botones PT / ES / EN (arriba derecha) |
| Empezar un código | Pestaña **Clasificador** |
| Buscar un sistema | Pestaña **Buscar** |
| Formulario CIF | Pestaña **Formularios CIF** |
| Convertir puntuación | Botón flotante ∑ |
| Exportar códigos | Grupo de consulta → Descargar CSV |
| Limpiar todo el formulario | Botón “Limpiar formulario” |

---

## 9. Fuentes oficiales

- CBDF (COFFITO): https://cbdf.coffito.gov.br/
- Core Sets CIF: https://icf-core-sets.org/
- CIF (OMS): https://www.who.int/standards/classifications/international-classification-of-functioning-disability-and-health

---

**¿Dudas o mejoras?**  
Usa la pestaña **Colabora** (las sugerencias se guardan solo en tu navegador) o contacta al equipo que mantiene esta réplica educativa.
