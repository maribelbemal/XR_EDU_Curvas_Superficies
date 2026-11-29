# XR-EDU · Curvas y superficies en realidad mixta

**Autores:** Enrique García | M. Isabel Berenguer · Proyecto de Innovación Docente XR-EDU, Universidad de Granada.

🌐 **[Abrir la aplicación](https://maribelbemal.github.io/XR_EDU_Curvas_Superficies/)**. Funciona en el navegador del ordenador, del móvil y de las **Meta Quest 3**, sin instalar nada.

Material del Proyecto de Innovación Docente **XR-EDU** (Universidad de Granada) para la asignatura *Fundamentos Matemáticos en la Arquitectura II* (Grado en Estudios de Arquitectura): **Bloque II** (curvas y superficies implícitas) y **Bloque III** (curvas y superficies parametrizadas).

## Contenido del repositorio

| Carpeta | Qué contiene |
|---|---|
| `docs/` | Aplicación web (HTML + JavaScript, sin dependencias). Es la carpeta que publica GitHub Pages. |
| `taller/` | Taller de 2 horas en LaTeX: tres cuadernos de actividades (modelos A, B y C) y la guía de la sesión con las soluciones. |
| `taller/pdf/` | Los tres documentos ya compilados en PDF. |
| `tests/` | Pruebas automáticas (`npm test`). |

## Qué hace la aplicación

La aplicación se abre con una **pantalla de inicio** con dos entradas, **Curvas** y **Superficies**, y los colores corporativos de la Universidad de Granada (Pantone 711, `#CB2C30`). Cada sección muestra solo sus tipos y herramientas, y tiene un botón «‹ Inicio» para volver. En las gafas, el menú flotante empieza también con esas dos entradas. Para entrar directamente: `?seccion=curvas` o `?seccion=superficies`.


Cuatro tipos de objeto, que se eligen con las pestañas:

| | Implícitas | Parametrizadas |
|---|---|---|
| **Curvas** | En el plano, `f(x, y) = 0`: cónicas, lemniscata, folium, cardioide… En el espacio, como intersección `F = 0`, `G = 0`: Viviani, bóveda de arista, secciones… | `r(t)`: hélice, elipse, cicloide, Viviani, cúbica alabeada, nudo de trébol… |
| **Superficies** | `F(x, y, z) = 0`: todas las cuádricas y el toro | `φ(u, v)` general (esfera, toro, helicoide, Möbius…) y tres generadores con la notación de clase: **de revolución** φ(u,v) = (x(u)·cos v, x(u)·sen v, z(u)), **de traslación** φ(u,v) = α(u) + β(v) − P₀ (P₀ se calcula solo) y **regladas** φ(u,v) = α(u) + v·g(u). Se ven las curvas generadoras y la superficie se puede construir paso a paso. |

Las fórmulas se escriben como en cualquier programa: `x^2`, `2*x`, `sin(t)`, `cos(t)`, `tan(t)`, `asin`, `acos`, `atan`, `sinh`, `cosh`, `exp(x)`, `log(x)` (logaritmo neperiano), `sqrt(x)`, `pi`. El caso explícito se escribe como implícito: `y = sin(2*x)` (curva) o `z = x^2 - y^2` (superficie). Se admite «izquierda = derecha».

Cada objeto tiene sus herramientas:

- **Curvas implícitas en el plano:** rectas tangente y normal (con ∇f) y puntos singulares.
- **Curvas en el espacio como intersección de dos superficies:** vector tangente ∇F × ∇G y plano normal.
- **Curvas parametrizadas en el plano:** rectas tangente y normal, y longitud de arco.
- **Curvas parametrizadas en el espacio:** triedro de Frenet (T naranja, N rosa, B amarillo) con curvatura, torsión, radio y circunferencia osculatriz; rectas tangente, normal principal y binormal; planos osculador, normal y rectificante; recorrido animado y longitud de arco.
- **Superficies implícitas:** plano de corte (`z = k`, `x = k`, `y = k` o el plano inclinado `z = m·x + k`), familia de secciones, plano tangente y recta normal.
- **Superficies parametrizadas:** plano tangente con `φ_u` y `φ_v`, recta normal, curvas coordenadas por P, elemento de área y construcción paso a paso (revolución, traslación y regladas).

Los cálculos (derivadas en general y su valor en el punto) **solo se muestran si se marca «Comprobar mis cálculos»**, para que el alumnado calcule primero y compruebe después.

En la barra vertical de la derecha del dibujo están las vistas **3D**, **Gafas** (realidad mixta en las Meta Quest 3), **AR móvil**, **AR hoja** (con la hoja impresa) y **Webcam**, y los botones para recentrar, copiar el **Enlace** a la vista actual y guardar una imagen.

Se mantiene todo lo que hacía la versión anterior (**Surface Lab**): menú 3D en las gafas, teclado matemático, rotación, desplazamiento y escala con los mandos, detección de mesa o suelo, sombra virtual, ajuste automático del tamaño a la mesa, webcam en el ordenador y capturas PNG. En el ordenador el fondo es blanco por defecto; con el selector «Fondo» se puede cambiar a gris claro u oscuro.

Los ejes siguen el convenio de clase: sistema **dextrógiro** con *z* hacia arriba, *x* rojo, *y* verde y *z* azul, con marcas en cada unidad.

### Enlaces directos

El botón **Enlace** copia la dirección de la vista actual, con el objeto, el punto y las herramientas activadas. Los códigos QR de los cuadernos usan enlaces cortos: `?act=A7` abre la actividad 7 del modelo A (la tabla está en `docs/actividades.mjs`).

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

## AR en el móvil

- **Android (Chrome):** pulsa **AR móvil**, mueve el móvil hacia la mesa y tócala cuando aparezca el círculo. Un dedo gira la figura y dos dedos cambian su tamaño. **☰ Menú y herramientas** abre el menú sin salir de la cámara.
- **iPhone (Safari):** pulsa **AR móvil** y se abre la vista de realidad aumentada de Apple con la figura fija y las herramientas que estuvieran activadas.

## AR con hoja impresa

La vista **AR hoja** usa una hoja de referencia impresa como origen de coordenadas: la figura sale del punto O de la hoja y se queda anclada a ella aunque se mueva la hoja o el móvil. Funciona en el navegador de Android, de iPhone y del ordenador (con su cámara), sin instalar nada.

1. Imprime `docs/hoja_referencia.pdf` (también en `taller/pdf/`) a tamaño real, en A4 apaisado. Cada cuadrado negro debe medir 5 cm.
2. Pon la hoja plana sobre la mesa, pulsa **AR hoja** y apunta con la cámara. Basta con que se vea uno de los cuatro cuadrados, aunque con los cuatro la figura está más estable.
3. Con **Tamaño − / +** cambias la escala y con **Subir figura** la levantas del papel.

Los ejes x e y de la aplicación coinciden con los dibujados en la hoja. La detección usa [js-aruco2](https://github.com/damianofalcioni/js-aruco2) (licencia MIT, en `docs/vendor/aruco/`) y la hoja se genera con `taller/generar_hoja.py`.

## Publicar los cambios (GitHub Pages)

La primera vez: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, carpeta `/docs` → Save**. Desde entonces, cada cambio que se suba a la rama `main` se publica solo en 1 o 2 minutos. La dirección pública es `https://maribelbemal.github.io/XR_EDU_Curvas_Superficies/`. Ten en cuenta que GitHub Pages genera una web **pública**.

Para probar en el ordenador sin publicar: `python3 -m http.server 8000 --directory docs` y abre <http://localhost:8000>.

## Documentos del taller (LaTeX)

Están en `taller/` y comparten el estilo `xredu.sty`. Se pueden compilar en Overleaf (sube la carpeta completa) o en local con `pdflatex`. Los PDF ya compilados están en `taller/pdf/`.

- `modelo_A.tex`, `modelo_B.tex`, `modelo_C.tex`: cuadernos de actividades, con las mismas 11 actividades sobre objetos distintos. Se generan con `python3 generar_modelos.py`, que también actualiza los enlaces cortos de los códigos QR (`docs/actividades.mjs`).
- `guia_sesion_soluciones.tex`: organización de la sesión y soluciones de los tres modelos.

## Pruebas

`npm test` (necesita Node.js 22 o superior). Comprueban, entre otras cosas, que la curvatura y la torsión de la hélice son exactas, las secciones cónicas del cono y del hiperboloide, el plano tangente, la orientación dextrógira de los ejes y el menú de las gafas.

## Licencia

- **Código de la aplicación** (`docs/`, `tests/`): © 2026 Enrique García y M. Isabel Berenguer. Licencia [MIT](LICENSE): puedes usarlo, copiarlo y modificarlo citando la autoría.
- **Materiales docentes** (`taller/`): © 2026 M. Isabel Berenguer. Licencia [Creative Commons BY-NC-SA 4.0](LICENCIA-MATERIALES.md): puedes compartirlos y adaptarlos citando la autoría, sin fines comerciales y con la misma licencia.

