# XR-EDU · Curvas y superficies en realidad mixta

**Autores:** Enrique García | M. Isabel Berenguer · Proyecto de Innovación Docente XR-EDU, Universidad de Granada.

🌐 **[Abrir la aplicación](https://maribelbemal.github.io/XR_EDU_Curvas_Superficies/)**. Funciona en el navegador del ordenador, del móvil y de las **Meta Quest 3**, sin instalar nada.

Material del Proyecto de Innovación Docente **XR-EDU** (Universidad de Granada) para la asignatura *Fundamentos Matemáticos en la Arquitectura II* (Grado en Estudios de Arquitectura): **Bloque II** (curvas y superficies implícitas) y **Bloque III** (curvas y superficies parametrizadas).

## Contenido del repositorio

| Carpeta | Qué contiene |
|---|---|
| `docs/` | Aplicación web (HTML + JavaScript, sin dependencias). Es la carpeta que publica GitHub Pages. |
| `taller/` | Taller de 2 horas en LaTeX: tres cuadernos de actividades (modelos A, B y C) y la guía docente con las soluciones. |
| `taller/pdf/` | Los tres documentos ya compilados en PDF. |
| `tests/` | Pruebas automáticas (`npm test`). |

## Qué hace la aplicación

La aplicación se abre con una **pantalla de inicio** con dos entradas, **Curvas** y **Superficies**, y los colores corporativos de la Universidad de Granada (Pantone 711, `#CB2C30`). Cada sección muestra solo sus tipos y herramientas, y tiene un botón «‹ Inicio» para volver. En las gafas, el menú flotante empieza también con esas dos entradas. Para entrar directamente: `?seccion=curvas` o `?seccion=superficies`.


Cuatro tipos de objeto, que se eligen con las pestañas:

| | Implícitas | Parametrizadas |
|---|---|---|
| **Curvas** | En el plano, `f(x, y) = 0`: cónicas, lemniscata, folium, cardioide… En el espacio, como intersección `F = 0`, `G = 0`: Viviani, bóveda de arista, secciones… | `r(t)`: hélice, elipse, cicloide, Viviani, cúbica alabeada, nudo de trébol… |
| **Superficies** | `F(x, y, z) = 0`: todas las cuádricas y el toro | `φ(u, v)` general (esfera, toro, helicoide, Möbius…) y tres generadores con la notación de clase: **de revolución** φ(u,v) = (x(u)·cos v, x(u)·sen v, z(u)), **de traslación** φ(u,v) = α(u) + β(v) − P₀ (P₀ se calcula solo) y **regladas** φ(u,v) = α(u) + v·g(u). Se ven las curvas generadoras y la superficie se puede construir paso a paso. |

Se admiten `sen`, `tg`, `senh`, `arcsen`, `arctg` además de `sin`, `tan`… El caso explícito se escribe como implícito: `y = sin(2*x)` (curva) o `z = x^2 - y^2` (superficie). Se admite «izquierda = derecha».

Y tres herramientas, más la recta tangente con ∇f (curvas implícitas planas) y con ∇F × ∇G (curvas intersección de dos superficies):

- **Plano de corte** (superficies explícitas e implícitas): planos `z = k`, `x = k`, `y = k`, `z = m·x + k` y `z = m·y + k`. Dibuja la sección en blanco. En las gafas el plano se puede mover con el mando.
- **Plano tangente y vector normal** en un punto elegido por coordenadas o señalado con el mando o con doble clic. En las parametrizadas dibuja también `φ_u` y `φ_v`.
- **Triedro de Frenet** (T naranja, N rosa, B amarillo), con curvatura, torsión y circunferencia osculatriz. Recorrido animado de la curva.

Los cálculos (derivadas en general y su valor en el punto: gradiente, plano tangente, T, N, B, κ, τ…) **solo se muestran si se marca «Comprobar mis cálculos»**, para que el alumnado prediga primero y compruebe después.

Se mantiene todo lo que hacía **Surface Lab** (repositorio [Lab_Math_XR_Parametric](https://github.com/maribelbemal/Lab_Math_XR_Parametric)): menú 3D en las gafas, teclado matemático, rotación, desplazamiento y escala con los mandos, detección de mesa o suelo, sombra virtual, ajuste automático del tamaño a la mesa, webcam en el ordenador y capturas PNG. En el ordenador el fondo es blanco por defecto; con el selector «Fondo» se puede cambiar a gris claro u oscuro.

Los ejes siguen el convenio de clase: sistema **dextrógiro** con *z* hacia arriba, *x* rojo, *y* verde y *z* azul, con marcas en cada unidad.

### Enlaces directos a un ejemplo

Se añaden a la dirección de la aplicación. Por ejemplo, `?modo=implicit&ejemplo=4&corte=1` abre el cono con el plano de corte activo.

- `modo`: `icurve` (curvas implícitas planas), `scurve` (curvas implícitas en R³), `curve` (curvas parametrizadas), `implicit` (superficies implícitas) o `parametric` (superficies parametrizadas).
- `ejemplo`: número del ejemplo, empezando por 0.
- `tipo` (solo con `modo=parametric`): `general`, `revolution`, `translation` o `ruled`.
- `corte=1` o `tangente=1`: activa la herramienta correspondiente.

## Uso en las Meta Quest 3

1. Abre **Meta Quest Browser** y entra en la dirección de la aplicación. Conviene guardarla en marcadores.
2. Pulsa **Gafas** (a la derecha del dibujo) y acepta los permisos.
3. Controles:
   - **Gatillo** sobre un botón: pulsarlo.
   - **Gatillo mantenido** sobre la cabecera del menú: mover el menú.
   - **Gatillo mantenido** sobre la figura: girarla.
   - **Agarre lateral**: desplazar la figura.
   - **Joysticks**: rotar (izquierdo) y escalar (derecho).
   - **A o X**: recentrar el menú.

> ⚠️ La aplicación se ha probado en el ordenador (Chrome) y con pruebas automáticas, pero **todavía no en unas Quest 3 reales**. Antes del taller, haz una prueba completa en unas gafas.

## Publicar los cambios (GitHub Pages)

La primera vez: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, carpeta `/docs` → Save**. Desde entonces, cada cambio que se suba a la rama `main` se publica solo en 1 o 2 minutos. La dirección pública es `https://maribelbemal.github.io/XR_EDU_Curvas_Superficies/`. Ten en cuenta que GitHub Pages genera una web **pública**.

Para probar en el ordenador sin publicar: `python3 -m http.server 8000 --directory docs` y abre <http://localhost:8000>.

## Documentos del taller (LaTeX)

Están en `taller/` y comparten el estilo `xredu.sty`. Se pueden compilar en Overleaf (sube la carpeta completa) o en local con `pdflatex`. Los PDF ya compilados están en `taller/pdf/`.

- `modelo_A.tex`, `modelo_B.tex`, `modelo_C.tex`: cuadernos de actividades, con las mismas 11 actividades sobre objetos distintos. Se generan con `python3 generar_modelos.py`, que también actualiza los enlaces cortos de los códigos QR (`docs/actividades.mjs`).
- `guia_docente.tex`: organización de la sesión, preparación de las gafas, soluciones de los tres modelos y cuestionario previo y posterior.

## Pruebas

`npm test` (necesita Node.js 22 o superior). Comprueban, entre otras cosas, que la curvatura y la torsión de la hélice son exactas, las secciones cónicas del cono y del hiperboloide, el plano tangente, la orientación dextrógira de los ejes y el menú de las gafas.

## Licencia

- **Código de la aplicación** (`docs/`, `tests/`): © 2026 Enrique García y M. Isabel Berenguer. Licencia [MIT](LICENSE): puedes usarlo, copiarlo y modificarlo citando la autoría.
- **Materiales docentes** (`taller/`): © 2026 M. Isabel Berenguer. Licencia [Creative Commons BY-NC-SA 4.0](LICENCIA-MATERIALES.md): puedes compartirlos y adaptarlos citando la autoría, sin fines comerciales y con la misma licencia.

