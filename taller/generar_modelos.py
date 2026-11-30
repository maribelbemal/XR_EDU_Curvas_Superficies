# Genera los tres cuadernos del taller (modelos A, B y C) a partir de una misma plantilla.
# Uso: python3 generar_modelos.py   → modelo_A.tex, modelo_B.tex, modelo_C.tex
# Cada actividad lleva un código QR con un enlace que abre la aplicación con ese objeto y esa herramienta.
import urllib.parse as up

BASE = 'https://maribelbemal.github.io/XR_EDU_Curvas_Superficies/?'
PI2 = '6.283185307179586'


def qr(query):
    """Enlace codificado para LaTeX (\\href y \\qrcode): % y & escapados."""
    q = up.quote(query, safe='=&,.*/()-')
    return q.replace('%', '\\%').replace('&', '\\&')


# --------------------------------------------------------------------------- datos de cada modelo
M = {
 'A': dict(
  icurve=dict(nombre='el folium de Descartes', eq='x^3+y^3=3xy', P=r'\left(\tfrac32,\ \tfrac32\right)', Pdec='(1{,}5;\\ 1{,}5)',
              link='modo=icurve&ejemplo=0&e.icurve-eq=x^3+y^3 = 3*x*y&dom=2.5&tangente=1&pt=1.5,1.5,0', escribe='x^3+y^3 = 3*x*y'),
  cuadrica=dict(nombre='un hiperboloide', eq='x^2+y^2-z^2=1', escribe='x^2+y^2-z^2 = 1',
                planos=['z=0', 'z=1', 'x=0', 'x=1', r'x=\tfrac32'], link='modo=implicit&ejemplo=2&familia=1&co=z'),
  tangente=dict(eq=r'\dfrac{x^2}{9}+\dfrac{y^2}{4}+z^2=1', escribe='x^2/9+y^2/4+z^2 = 1',
                punto=r'P=(2,\,1,\,z_0)\text{ con }z_0>0', calc=r'Calcula $z_0$, $\nabla F(P)$, el plano tangente y la recta normal en $P$.',
                pos=r'$x_0=2$ e $y_0=1$ (la aplicación calcula $z_0$)',
                pregunta=r'Rodea la figura. ¿El plano toca la superficie solo en $P$ o la atraviesa?',
                link='modo=implicit&ejemplo=1&tangente=1&nline=1&pt=2,1,0.5528'),
  inter=dict(F='x^2+y^2+z^2=4', G='(x-1)^2+y^2=1', Fe='x^2+y^2+z^2 = 4', Ge='(x-1)^2+y^2 = 1', nombres='una esfera y un cilindro',
             P=r'(1,\,1,\,\sqrt2)', pt='1, 1 y 1,414', pregunta=r'Esta curva se llama \emph{curva de Viviani}. Desmarca las superficies para verla sola: ¿qué forma tiene?',
             link='modo=scurve&ejemplo=0&tangente=1&pt=1,1,1.4142136'),
  plana=dict(nombre='la cicloide', alpha=r'\alpha(t)=(t-\sin t,\ 1-\cos t)', desc='la curva que describe un punto de una rueda de radio 1 al rodar',
             t0=r'\pi/2', intervalo=r'[0,\,2\pi]', pista=r'Usa que $1-\cos t=2\sin^2(t/2)$.',
             sing=r'¿En qué valores de $t$ se anula $\alpha^\prime(t)$? ¿Qué forma tiene la curva en esos puntos?',
             x='t-sin(t)', y='1-cos(t)', t1='2*pi', arcodec='0 y $2\\pi$',
             link='modo=curve&tipo=plano&ejemplo=4&arco=0,' + PI2),
  espacio=dict(nombre='una hélice', alpha=r'\alpha(t)=\left(2\cos t,\ 2\sin t,\ \tfrac t2\right)', t0=r'\pi/2', intervalo=r'[0,\,2\pi]',
               medida='una vuelta', recorre=r'¿Cambian $\kappa$ y $\tau$ al recorrer la curva? ¿Hacia dónde apunta siempre \vecN?',
               x='2*cos(t)', y='2*sin(t)', z='t/2', t='$t=\\pi/2$',
               link='modo=curve&tipo=espacio&ejemplo=0&e.curve-x=2*cos(t)&e.curve-y=2*sin(t)&e.curve-z=t/2&e.t-min=0&e.t-max=4*pi&t=0.125&frel=pO,pN,pR'),
  param=dict(nombre='una esfera', phi=r'\varphi(u,v)=(2\sin u\cos v,\ 2\sin u\sin v,\ 2\cos u)', dom=r'u\in[0,\pi],\ v\in[0,2\pi]',
             uv=r'(u_0,v_0)=\left(\tfrac\pi3,\ \tfrac\pi4\right)', coord='¿Qué curvas de la superficie son $u=u_0$ y $v=v_0$? (piensa en la Tierra)',
             sing=r'Lleva $u_0$ a $0$. ¿Qué indica la aplicación? ¿Es la superficie o la parametrización la que tiene un problema en ese punto?',
             tipo='General', ej='Esfera', link='modo=parametric&tipo=general&ejemplo=0&tangente=1&coord=1&nline=1&pt=1.0471975512,0.7853981634,0'),
  tras=dict(a=r'\alpha(u)=(0,\ u,\ -u^2)', b=r'\beta(v)=(v,\ 0,\ v^2)', uv='(1,1)', ej='Paraboloide hiperbólico (Ej. 6.3.5)',
            link='modo=parametric&tipo=translation&ejemplo=0&tangente=1&pt=1,1,0'),
  rev=dict(alpha=r'\alpha(u)=(2+\cos u,\ 0,\ \sin u)', dom=r'u\in[0,2\pi]', que='la circunferencia de centro $(2,0,0)$ y radio 1 del plano $XZ$',
           pregunta=r'¿En qué puntos es vertical la normal? ¿Cómo es allí el plano tangente?', uv=r'\left(\tfrac\pi2,\ \tfrac\pi4\right)',
           link='modo=parametric&tipo=revolution&ejemplo=0&e.rev-x=2+cos(u)&e.rev-z=sin(u)&e.rev-u0=0&e.rev-u1=2*pi&tangente=1&pt=1.5707963268,0.7853981634,0'),
  reg=dict(alpha=r'\alpha(u)=(\cos u,\ \sin u,\ 0)', g=r'g(u)=(-\sin u,\ \cos u,\ 1)', eq='x^2+y^2-z^2=1', punto='(1,0,0)',
           extra='Por cada punto de esta superficie pasan \\emph{dos} rectas contenidas en ella. ¿Sabrías encontrar la otra que pasa por $(1,0,0)$?',
           link='modo=parametric&tipo=ruled&ejemplo=3&tangente=1&coord=1&pt=0,0,0'),
 ),
 'B': dict(
  icurve=dict(nombre='la cardioide', eq='(x^2+y^2-x)^2=x^2+y^2', P='(0,\\ 1)', Pdec='(0;\\ 1)',
              link='modo=icurve&ejemplo=7&tangente=1&pt=0,1,0', escribe='(x^2+y^2-x)^2 = x^2+y^2'),
  cuadrica=dict(nombre='un paraboloide', eq='z=x^2-y^2', escribe='z = x^2-y^2',
                planos=['z=1', 'z=0', 'z=-1', 'x=0', 'x=1'], link='modo=implicit&ejemplo=6&familia=1&co=z'),
  tangente=dict(eq='z=x^2+y^2', escribe='z = x^2+y^2', punto='P=(1,\\,1,\\,2)',
                calc=r'Comprueba que $P$ está en la superficie y calcula $\nabla F(P)$ (con $F=x^2+y^2-z$), el plano tangente y la recta normal en $P$.',
                pos=r'$x_0=1$ e $y_0=1$',
                pregunta=r'Rodea la figura. ¿El plano queda por debajo de la superficie, por encima, o la atraviesa?',
                link='modo=implicit&ejemplo=5&tangente=1&nline=1&pt=1,1,2'),
  inter=dict(F='x^2+y^2=1', G='z=x+y', Fe='x^2+y^2 = 1', Ge='z = x+y', nombres='un cilindro y un plano',
             P='(1,\\,0,\\,1)', pt='1, 0 y 1', pregunta='¿Qué tipo de curva es la intersección de un cilindro con un plano inclinado? ¿Es plana?',
             link='modo=scurve&ejemplo=4&tangente=1&pt=1,0,1'),
  plana=dict(nombre='la astroide', alpha=r'\alpha(t)=(\cos^3 t,\ \sin^3 t)', desc='una curva con cuatro picos',
             t0=r'\pi/4', intervalo=r'[0,\,\pi/2]', pista=r'Comprueba que $\|\alpha^\prime(t)\|=3\,|\sin t\cos t|$. ¿Cuánto mide entonces la curva entera?',
             sing=r'¿En qué valores de $t$ se anula $\alpha^\prime(t)$? ¿Qué pasa en esos puntos con la recta tangente?',
             x='cos(t)^3', y='sin(t)^3', t1='pi/2', arcodec='0 y $\\pi/2$',
             link='modo=curve&tipo=plano&ejemplo=6&e.pc-x=cos(t)^3&e.pc-y=sin(t)^3&e.pc-t0=0&e.pc-t1=2*pi&t=0.125&arco=0,1.5707963267948966'),
  espacio=dict(nombre='una curva alabeada', alpha=r'\alpha(t)=\left(t,\ t^2,\ \tfrac23\,t^3\right)', t0='1', intervalo='[0,\\,1]',
               medida='el tramo', recorre=r'Recorre la curva. ¿Son constantes $\kappa$ y $\tau$? ¿Qué relación observas entre ellas?',
               x='t', y='t^2', z='2*t^3/3', t='$t=1$',
               link='modo=curve&tipo=espacio&ejemplo=3&e.curve-x=t&e.curve-y=t^2&e.curve-z=2*t^3/3&e.t-min=-1.5&e.t-max=1.5&t=0.8333333333333334&frel=pO,pN,pR'),
  param=dict(nombre='un cilindro', phi=r'\varphi(u,v)=(\cos u,\ \sin u,\ v)', dom=r'u\in[0,2\pi],\ v\in[0,3]',
             uv=r'(u_0,v_0)=\left(\tfrac\pi4,\ 1\right)', coord='¿Qué curvas de la superficie son $u=u_0$ y $v=v_0$?',
             sing=r'¿Hay algún punto donde $\varphi_u\times\varphi_v$ se anule? ¿Qué relación hay entre la normal y el eje del cilindro?',
             tipo='General', ej='Cilindro',
             link='modo=parametric&tipo=general&ejemplo=3&e.param-x=cos(u)&e.param-y=sin(u)&e.param-z=v&e.u-min=0&e.u-max=2*pi&e.v-min=0&e.v-max=3&tangente=1&coord=1&nline=1&pt=0.7853981634,1,0'),
  tras=dict(a=r'\alpha(u)=(u,\ 0,\ u^2)', b=r'\beta(v)=(0,\ v,\ 0)', uv='(1,1)', ej='Cilindro parabólico',
            link='modo=parametric&tipo=translation&ejemplo=4&e.tr-ax=u&e.tr-ay=0&e.tr-az=u^2&e.tr-u0=-1.5&e.tr-u1=1.5&e.tr-bx=0&e.tr-by=v&e.tr-bz=0&e.tr-v0=-1.5&e.tr-v1=1.5&tangente=1&pt=1,1,0'),
  rev=dict(alpha=r'\alpha(u)=(u,\ 0,\ u^2)', dom=r'u\in[0,\tfrac32]', que='la parábola $z=x^2$ del plano $XZ$',
           pregunta=r'¿Qué ocurre con $\varphi_u\times\varphi_v$ en el vértice ($u=0$)? ¿Tiene la superficie un pico ahí, o es un problema de la parametrización?',
           uv='(1,\\ 0)',
           link='modo=parametric&tipo=revolution&ejemplo=4&e.rev-x=u&e.rev-z=u^2&e.rev-u0=0&e.rev-u1=1.5&tangente=1&pt=1,0,0'),
  reg=dict(alpha=r'\alpha(u)=(0,\ 0,\ u)', g=r'g(u)=(\cos u,\ \sin u,\ 0)', eq=r'y\cos z=x\sin z', punto=r'\left(\tfrac12,0,0\right)',
           extra='Esta superficie se llama \\emph{helicoide}. ¿Dónde la has visto en arquitectura?',
           link='modo=parametric&tipo=ruled&ejemplo=0&e.rg-ax=0&e.rg-ay=0&e.rg-az=u&e.rg-u0=0&e.rg-u1=2*pi&e.rg-gx=cos(u)&e.rg-gy=sin(u)&e.rg-gz=0&e.rg-v0=-1&e.rg-v1=1&tangente=1&coord=1&pt=0,0.5,0'),
 ),
 'C': dict(
  icurve=dict(nombre='una cúbica con un lazo', eq='y^2=x^3+x^2', P='(3,\\ 6)', Pdec='(3;\\ 6)',
              link='modo=icurve&ejemplo=0&e.icurve-eq=y^2 = x^3 + x^2&dom=7&tangente=1&pt=3,6,0', escribe='y^2 = x^3 + x^2'),
  cuadrica=dict(nombre='un hiperboloide', eq='x^2+y^2-z^2=-1', escribe='x^2+y^2-z^2 = -1',
                planos=['z=0', 'z=1', 'z=2', 'x=0', 'x=2'], link='modo=implicit&ejemplo=3&familia=1&co=z'),
  tangente=dict(eq='x^2+y^2-z^2=1', escribe='x^2+y^2-z^2 = 1', punto='P=(1,\\,1,\\,1)',
                calc=r'Comprueba que $P$ está en la superficie y calcula $\nabla F(P)$, el plano tangente y la recta normal en $P$.',
                pos=r'$x_0=1$ e $y_0=1$ (si sale $z_0<0$, pulsa $+$ en $z_0$)',
                pregunta=r'Rodea la figura. ¿El plano toca la superficie solo en $P$ o la atraviesa? ¿Qué forma tiene la intersección del plano con la superficie?',
                link='modo=implicit&ejemplo=2&tangente=1&nline=1&pt=1,1,1'),
  inter=dict(F='y^2+z^2=1', G='x^2+z^2=1', Fe='y^2+z^2 = 1', Ge='x^2+z^2 = 1', nombres='dos cilindros perpendiculares',
             P=r'\left(\tfrac35,\,\tfrac35,\,\tfrac45\right)', pt='0,6, 0,6 y 0,8',
             pregunta=r'Esta figura (dos bóvedas de cañón que se cruzan) se llama \emph{bóveda de arista}. ¿Qué forma tienen las curvas de intersección? ¿Son planas?',
             link='modo=scurve&ejemplo=1&tangente=1&pt=0.6,0.6,0.8'),
  plana=dict(nombre='la cardioide', alpha=r'\alpha(t)=(2\cos t-\cos 2t,\ 2\sin t-\sin 2t)', desc='la curva que describe un punto de una circunferencia que rueda alrededor de otra igual',
             t0=r'\pi/2', intervalo=r'[0,\,2\pi]', pista=r'Comprueba que $\|\alpha^\prime(t)\|^2=8-8\cos t=16\sin^2(t/2)$.',
             sing=r'¿En qué punto se anula $\alpha^\prime(t)$? ¿Qué forma tiene la curva allí?',
             x='2*cos(t)-cos(2*t)', y='2*sin(t)-sin(2*t)', t1='2*pi', arcodec='0 y $2\\pi$',
             link='modo=curve&tipo=plano&ejemplo=5&e.pc-x=2*cos(t)-cos(2*t)&e.pc-y=2*sin(t)-sin(2*t)&e.pc-t0=0&e.pc-t1=2*pi&t=0.25&arco=0,' + PI2),
  espacio=dict(nombre='una hélice', alpha=r'\alpha(t)=(3\cos t,\ 3\sin t,\ 4t)', t0='0', intervalo=r'[0,\,2\pi]',
               medida='una vuelta', recorre=r'¿Cambian $\kappa$ y $\tau$ al recorrer la curva? ¿Cómo gira el plano osculador?',
               x='3*cos(t)', y='3*sin(t)', z='4*t', t='$t=0$',
               link='modo=curve&tipo=espacio&ejemplo=0&e.curve-x=3*cos(t)&e.curve-y=3*sin(t)&e.curve-z=4*t&e.t-min=0&e.t-max=4*pi&t=0&frel=pO,pN,pR'),
  param=dict(nombre='un cono', phi=r'\varphi(u,v)=(v\cos u,\ v\sin u,\ v)', dom=r'u\in[0,2\pi],\ v\in[0,2]',
             uv=r'(u_0,v_0)=(0,\ 1)', coord='¿Qué curvas de la superficie son $u=u_0$ y $v=v_0$?',
             sing=r'¿Qué ocurre con $\varphi_u\times\varphi_v$ en el vértice ($v=0$)? ¿Tiene ahí la superficie plano tangente?',
             tipo='General', ej='Cono',
             link='modo=parametric&tipo=general&ejemplo=4&e.param-x=v*cos(u)&e.param-y=v*sin(u)&e.param-z=v&e.u-min=0&e.u-max=2*pi&e.v-min=0&e.v-max=2&tangente=1&coord=1&nline=1&pt=0,1,0'),
  tras=dict(a=r'\alpha(u)=(0,\ 2\cos u,\ 2\sin u)', b=r'\beta(v)=(v,\ 2,\ 0)', uv=r'\left(\tfrac\pi2,\ 1\right)', ej='Bóveda de cañón',
            link='modo=parametric&tipo=translation&ejemplo=3&tangente=1&pt=1.5707963268,1,0'),
  rev=dict(alpha=r'\alpha(u)=(\cosh u,\ 0,\ u)', dom=r'u\in[-1{,}2;\ 1{,}2]', que='la catenaria $x=\\cosh z$ del plano $XZ$',
           pregunta=r'¿Cuál es la circunferencia más pequeña de la superficie (la «cintura»)? ¿Cómo es el plano tangente en sus puntos?',
           uv='(0,\\ 0)',
           link='modo=parametric&tipo=revolution&ejemplo=6&tangente=1&pt=0,0,0'),
  reg=dict(alpha=r'\alpha(u)=(u,\ u,\ 0)', g=r'g(u)=(1,\ -1,\ 4u)', eq='z=x^2-y^2', punto='(0,0,0)',
           extra='Por cada punto de esta superficie pasan \\emph{dos} rectas contenidas en ella. ¿Sabrías encontrar la otra que pasa por el origen?',
           link='modo=parametric&tipo=ruled&ejemplo=4&tangente=1&coord=1&pt=0,0,0'),
 ),
}

# --------------------------------------------------------------------------- texto común
INTRO = r"""
\section*{Qué vas a hacer y por qué}
En clase dibujamos curvas y superficies en la pizarra, que es plana, y casi todo lo que sabemos de ellas sale de \emph{calcular}: derivadas, gradientes, productos vectoriales, integrales. En este taller vas a dar un paso más: \textbf{calcular en papel y después ver en el espacio} lo que has calculado. Con unas gafas de realidad mixta, la figura aparece sobre la mesa del aula; puedes rodearla, girarla, cortarla con planos y ver tus vectores, rectas y planos como objetos de colores.

En cada actividad seguirás el mismo camino:
\begin{enumerate}[leftmargin=1.6em,itemsep=1pt]
  \item \textbf{Calcula} en papel lo que se pide.
  \item \textbf{Predice} qué deberías ver antes de mirar.
  \item \textbf{Comprueba} con las gafas, el móvil o el ordenador.
  \item \textbf{Explica} con tus palabras qué has visto y si coincide con tu cálculo.
\end{enumerate}
Porque entender la forma es tan importante como saber calcularla: cuando ves que el plano que has calculado toca la superficie justo en un punto, o que el vector tangente que te ha salido sigue de verdad la curva, el cálculo deja de ser una receta y pasa a tener sentido.
"""

ORGANIZACION = r"""
\section*{Organización del taller}
Trabajaréis en \textbf{equipos}, con \textbf{unas gafas por equipo}. Quien no lleve las gafas en ese momento sigue la actividad con su \textbf{móvil} (\menu{AR móvil}, con la figura sobre la mesa, o \menu{AR tarjeta}, sobre una tarjeta en la mano) o con el \textbf{ordenador} (vista en 3D). Así todo el equipo ve la figura a la vez.

En las actividades verás dos iconos:\par\smallskip
\begin{tabular}{@{}cl@{}}
\papel & lo que tienes que hacer \textbf{a mano}, en papel;\\[6pt]
\gafas & lo que compruebas \textbf{con la aplicación}: en las gafas, el ordenador o el móvil.\\
\end{tabular}\par\smallskip
Organizaos como prefiráis: repartid los cálculos, turnaos con las gafas y comentad lo que veis. Lo importante es que, al terminar, \textbf{el cuaderno tenga resueltas todas las actividades}.

\begin{aviso}
\textbf{Seguridad y bienestar.} Usa las gafas sentado o de pie sin desplazarte, con espacio libre a tu alrededor. No las lleves más de 10--15 minutos seguidos; si notas mareo o cansancio visual, quítatelas y descansa. Límpialas con las toallitas antes de pasarlas.
\end{aviso}
"""

GUIA = r"""
\section*{Guía rápida de la aplicación}
\begin{minipage}[t]{0.70\linewidth}
La aplicación funciona en el navegador de las gafas, del móvil y del ordenador:
\begin{center}\url{\appurlraw}\end{center}
\textbf{Cada actividad tiene un código QR}: escanéalo con el móvil y se abre el objeto con la herramienta ya preparada. En la barra de la derecha del dibujo eliges dónde verlo: \menu{3D} (en la pantalla), \menu{Gafas} (realidad mixta en las Meta Quest) , \menu{AR móvil} (sobre la mesa) o \menu{AR tarjeta} (sobre una tarjeta en la mano).
\end{minipage}\hfill
\begin{minipage}[t]{0.26\linewidth}\centering
\vspace{2pt}\qrcode[height=2.6cm]{\appurlraw}\par{\scriptsize Página de inicio}
\end{minipage}

\medskip
\begin{tabularx}{\linewidth}{@{}>{\raggedright\arraybackslash\bfseries}p{3.4cm}X@{}}
\toprule
Dónde & Cómo se maneja\\\midrule
Gafas & Gatillo sobre un botón: pulsarlo. Gatillo mantenido sobre la figura: girarla. Botón lateral de agarre: desplazarla. Joystick: girar o cambiar el tamaño. Botón A o X: traer el menú delante de ti.\\
Móvil (\menu{AR móvil}) & Toca la mesa cuando aparezca el círculo para colocar la figura. Un dedo: girarla. Dos dedos: acercarla o alejarla. \menu{☰ Menú y herramientas} abre el menú.\\
Móvil (\menu{AR tarjeta}) & Sostén la tarjeta delante de la cámara sin tapar el cuadrado negro: la figura aparece encima y se mueve con ella. \menu{Tamaño − / +} cambia su tamaño.\\
Ordenador & Arrastra para girar, rueda para acercar, doble clic para elegir un punto.\\\bottomrule
\end{tabularx}

\textbf{Cómo se elige el objeto.} La portada tiene dos entradas, \menu{Curvas} y \menu{Superficies}. En cada una eliges el tipo en un cuadro con dos columnas, \menu{Implícitas} y \menu{Parametrizadas}; en curvas, \menu{En el plano} o \menu{En el espacio}; en superficies parametrizadas, \menu{General}, \menu{Revolución}, \menu{Traslación} o \menu{Regladas}. Escribe las fórmulas como en cualquier programa: \texttt{x\^{}2}, \texttt{2*x}, \texttt{sin(t)}, \texttt{cos(t)}, \texttt{exp(x)}, \texttt{log(x)}, \texttt{sqrt(x)}, \texttt{pi}.

\textbf{Herramientas.} Cada objeto tiene las suyas: rectas tangente y normal, vector tangente y plano normal, triedro de Frenet con sus rectas y planos, longitud de arco, plano de corte y familia de secciones, plano tangente y recta normal, curvas coordenadas y construcción de superficies. \menu{Comprobar mis cálculos} muestra las derivadas en general y su valor en el punto: \textbf{márcalo solo después de haber hecho tu cálculo}. Los ejes son \textcolor{xaxisx}{$x$ rojo}, \textcolor{xaxisy}{$y$ verde} y \textcolor{xaxisz}{$z$ azul}, con una marca en cada unidad.
"""

CIERRE = r"""
\section*{Para terminar}
\begin{tarea}{Reflexión del equipo}
\begin{enumerate}[leftmargin=1.4em]
  \item ¿Qué resultado os sorprendió al verlo en el espacio, aunque lo hubierais calculado bien?
  \item ¿En qué actividad os ayudó más ver la figura? ¿En cuál no aportó mucho?
\end{enumerate}
\respuesta[2.6cm]
\end{tarea}
\licencia
\end{document}
"""


def act(n, titulo, cuerpo):
    return f"\n\\begin{{tarea}}{{Actividad {n}. {titulo}}}\n{cuerpo}\n\\end{{tarea}}\n"


ACTS = {}   # código corto → enlace completo (se escribe en docs/actividades.mjs)


def gafas(link, texto, codigo=None):
    """Línea GAFAS con un QR corto (?act=código) que la aplicación traduce al enlace completo."""
    ACTS[codigo] = up.quote(link, safe='=&,.*/()-')
    return f"\\gafasqr{{act={codigo}}}{{{texto}}}\n"


def modelo(letra):
    d = M[letra]
    out = [r"""\documentclass[11pt]{article}
\usepackage{xredu}
\fancyhead[L]{\small\color{xgrey}Curvas y superficies en realidad mixta · Modelo """ + letra + r"""}
\begin{document}
\portadamodelo{""" + letra + r"""}
\equipo
""", INTRO, ORGANIZACION, GUIA, "\\newpage\n\\section*{Actividades}\n"]

    # 1. Cónicas en el cono (igual en los tres modelos)
    out.append(act(1, r'Todas las cónicas dentro de un cono $\;x^2+y^2=z^2$', r"""
\papel\ \textbf{(a)} Corta el cono con el plano $z=m\,x+k$. Sustituye y simplifica hasta obtener una ecuación en $x$ e $y$:
\respuesta[1.5cm]
\papel\ \textbf{(b)} Completa la tabla \emph{antes} de mirar.
\begin{center}
\begin{tabularx}{\linewidth}{|c|c|X|X|}
\hline\rowcolor{xtealsoft}
$m$ & $k$ & \textbf{Cónica predicha} & \textbf{Observada}\\\hline
$0$ & $1$ & & \\\hline
$0{,}5$ & $1$ & & \\\hline
$1$ & $1$ & & \\\hline
$2$ & $1$ & & \\\hline
$0{,}5$ & $0$ & & \\\hline
$2$ & $0$ & & \\\hline
\end{tabularx}
\end{center}
""" + gafas('modo=implicit&ejemplo=4&corte=1&co=zx&cm=0.5&ck=1', codigo=letra+'1', texto=
            r"\menu{Superficies} $\to$ \menu{Implícitas}, ejemplo \menu{Cono}. Abre \menu{Plano de corte}, elige el plano $z=m\cdot x+k$ y ajusta $m$ y $k$. Rodea la figura para ver la sección.") + r"""
\textbf{(c)} ¿Qué relación entre la pendiente $m$ del plano y la de las generatrices del cono decide si sale elipse, parábola o hipérbola? ¿Qué ocurre cuando el plano pasa por el vértice?
\respuesta[1.8cm]"""))

    # 2. Curva implícita en el plano
    c = d['icurve']
    out.append(act(2, f'Una curva implícita en el plano: {c["nombre"]}', rf"""
Sea la curva ${c['eq']}$.

\papel\ \textbf{{(a)}} Comprueba que $P={c['P']}$ está en la curva. Calcula $\nabla f(P)$ y las ecuaciones de las rectas tangente y normal en $P$.
\respuesta[2.8cm]
""" + gafas(c['link'], codigo=letra+'2', texto=rf"\menu{{Curvas}} $\to$ \menu{{Implícitas}} $\to$ \menu{{En el plano}}. Escribe \texttt{{{c['escribe'].replace('^', chr(92)+'^{}')}}}. Abre \menu{{Rectas tangente y normal}}, actívalas y pon el punto en ${c['Pdec']}$. Marca \menu{{Comprobar mis cálculos}}.") + r"""
\textbf{(b)} Lleva el punto al origen. ¿Qué indica la aplicación? ¿Qué forma tiene la curva cerca de ese punto? ¿Por qué no hay una única recta tangente?
\respuesta[1.6cm]"""))

    # 3. Cuádrica y cortes
    c = d['cuadrica']
    filas = ''.join(f"${p}$ & & \\\\\\hline\n" for p in c['planos'])
    out.append(act(3, f'Cortes de una cuádrica con planos: ${c["eq"]}$', rf"""
\papel\ \textbf{{(a)}} Sustituye cada plano en la ecuación, escribe la sección y di qué cónica es (o si es degenerada o vacía).
\begin{{center}}
\begin{{tabularx}}{{\linewidth}}{{|c|X|X|}}
\hline\rowcolor{{xtealsoft}}
\textbf{{Plano}} & \textbf{{Ecuación de la sección}} & \textbf{{Cónica}}\\\hline
{filas}\end{{tabularx}}
\end{{center}}
\papel\ \textbf{{(b)}} Con las secciones $z=k$ (para cualquier $k$) y $x=k$, ¿qué cuádrica es?
\respuesta[1.2cm]
""" + gafas(c['link'], codigo=letra+'3', texto=rf"\menu{{Superficies}} $\to$ \menu{{Implícitas}}. Escribe \texttt{{{c['escribe'].replace('^', chr(92)+'^{}')}}}. Abre \menu{{Plano de corte}} y activa \menu{{Familia de secciones}}: verás nueve secciones a la vez, de azul ($k$ menor) a rojo ($k$ mayor). Cambia el tipo de plano a $x=k$ y mueve un plano suelto para comprobar cada fila.") + r"""
\textbf{(c)} ¿Para qué planos sale una cónica degenerada? ¿Qué tienen de especial?
\respuesta[1.4cm]"""))

    # 4. Plano tangente y recta normal
    c = d['tangente']
    out.append(act(4, 'Plano tangente y recta normal a una superficie implícita', rf"""
Sea la superficie ${c['eq']}$ y el punto ${c['punto']}$.

\papel\ \textbf{{(a)}} {c['calc']}
\respuesta[3.2cm]
""" + gafas(c['link'], codigo=letra+'4', texto=rf"\menu{{Superficies}} $\to$ \menu{{Implícitas}}. Escribe \texttt{{{c['escribe'].replace('^', chr(92)+'^{}')}}}. Abre \menu{{Plano tangente}}, actívalo, pon {c['pos']} y marca \menu{{Recta normal por P}}.") + rf"""
\begin{{center}}
\begin{{tabularx}}{{\linewidth}}{{|l|X|X|}}
\hline\rowcolor{{xtealsoft}}
 & \textbf{{Tu cálculo}} & \textbf{{Aplicación}}\\\hline
$\nabla F(P)$ & & \\[4pt]\hline
Plano tangente & & \\[4pt]\hline
Recta normal & & \\[4pt]\hline
\end{{tabularx}}
\end{{center}}
\textbf{{(b)}} {c['pregunta']}
\respuesta[1.4cm]"""))

    # 5. Curva intersección
    c = d['inter']
    out.append(act(5, 'Una curva en el espacio como intersección de dos superficies', rf"""
Sea la curva intersección de {c['nombres']}: \ $F:\ {c['F']}$ \ y \ $G:\ {c['G']}$.

\papel\ \textbf{{(a)}} Comprueba que $P={c['P']}$ está en las dos superficies. Calcula $\nabla F(P)$, $\nabla G(P)$, el vector tangente $\nabla F(P)\times\nabla G(P)$, la recta tangente y el plano normal en $P$.
\respuesta[3.4cm]
""" + gafas(c['link'], codigo=letra+'5', texto=rf"\menu{{Curvas}} $\to$ \menu{{Implícitas}} $\to$ \menu{{En el espacio}}. Escribe $F$ y $G$. Abre \menu{{Vector tangente y plano normal}} y sitúa el punto en ({c['pt']}). Verás $\nabla F$ en azul, $\nabla G$ en naranja y $\nabla F\times\nabla G$ en rosa.") + rf"""
\textbf{{(b)}} ¿Por qué el vector tangente tiene que ser perpendicular a $\nabla F$ y a $\nabla G$ a la vez?
\respuesta[1.2cm]
\textbf{{(c)}} {c['pregunta']}
\respuesta[1.2cm]"""))

    # 6. Curva parametrizada plana
    c = d['plana']
    out.append(act(6, f'Una curva parametrizada en el plano: {c["nombre"]}', rf"""
Sea ${c['alpha']}$, {c['desc']}.

\papel\ \textbf{{(a)}} En $t_0={c['t0']}$ calcula $\alpha(t_0)$, $\alpha^\prime(t_0)$, $\|\alpha^\prime(t_0)\|$ y las rectas tangente y normal.
\respuesta[2.6cm]
\papel\ \textbf{{(b)}} Calcula la longitud de la curva para $t\in{c['intervalo']}$, \ $L=\displaystyle\int\|\alpha^\prime(t)\|\,dt$. \ {c['pista']}
\respuesta[2.4cm]
""" + gafas(c['link'], codigo=letra+'6', texto=rf"\menu{{Curvas}} $\to$ \menu{{Parametrizadas}} $\to$ \menu{{En el plano}}. Escribe $x(t)$ e $y(t)$. Abre \menu{{Rectas tangente y normal}} y después \menu{{Longitud de arco}} con $t_1$ y $t_2$ entre {c['arcodec']} (el tramo se resalta en amarillo).") + rf"""
\textbf{{(c)}} {c['sing']}
\respuesta[1.4cm]"""))

    # 7. Curva parametrizada en el espacio
    c = d['espacio']
    out.append(act(7, f'Una curva en el espacio: triedro de Frenet y sus planos', rf"""
Sea ${c['alpha']}$, \ {c['nombre']}.

\papel\ \textbf{{(a)}} En $t_0={c['t0']}$ calcula $\alpha^\prime$, $\alpha^{{\prime\prime}}$ y $\alpha^{{\prime\prime\prime}}$, y con ellos \vecT, \vecN, \vecB, la curvatura $\kappa$ y la torsión $\tau$.
\respuesta[3.6cm]
\papel\ \textbf{{(b)}} Escribe las ecuaciones de los planos osculador, normal y rectificante en $\alpha(t_0)$.
\begin{{center}}
\begin{{tabularx}}{{\linewidth}}{{|l|X|X|}}
\hline\rowcolor{{xtealsoft}}
 & \textbf{{Tu cálculo}} & \textbf{{Aplicación}}\\\hline
\vecT, \ \vecN, \ \vecB & & \\[10pt]\hline
$\kappa$ \ y \ $\tau$ & & \\[4pt]\hline
Plano osculador & & \\[4pt]\hline
Plano normal & & \\[4pt]\hline
Plano rectificante & & \\[4pt]\hline
\end{{tabularx}}
\end{{center}}
""" + gafas(c['link'], codigo=letra+'7', texto=rf"\menu{{Curvas}} $\to$ \menu{{Parametrizadas}} $\to$ \menu{{En el espacio}}. Escribe $x(t)$, $y(t)$ y $z(t)$. Abre \menu{{Triedro de Frenet, κ y τ}}, lleva el punto a {c['t']} y, en \menu{{Rectas y planos del triedro}}, activa los tres planos.") + rf"""
\textbf{{(c)}} {c['recorre']}
\respuesta[1.4cm]
\papel\ \textbf{{(d)}} Calcula la longitud de {c['medida']} ($t\in{c['intervalo']}$) y compruébala con \menu{{Longitud de arco}}.
\respuesta[1.4cm]"""))

    # 8. Superficie parametrizada
    c = d['param']
    out.append(act(8, f'Una superficie parametrizada: curvas coordenadas, plano tangente y área', rf"""
Sea ${c['phi']}$, con ${c['dom']}$ ({c['nombre']}).

\papel\ \textbf{{(a)}} En ${c['uv']}$ calcula $P=\varphi(u_0,v_0)$, $\varphi_u$, $\varphi_v$, $\varphi_u\times\varphi_v$, el plano tangente y la recta normal.
\respuesta[3.2cm]
""" + gafas(c['link'], codigo=letra+'8', texto=rf"\menu{{Superficies}} $\to$ \menu{{Parametrizadas}} $\to$ \menu{{General}}. Escribe $\varphi(u,v)$ y los intervalos. Abre \menu{{Plano tangente}}, sitúa el punto y marca \menu{{Curvas coordenadas}} y \menu{{Recta normal por P}}. La curva $v=v_0$ sale en naranja y $u=u_0$ en rosa.") + rf"""
\textbf{{(b)}} {c['coord']} ¿Por qué $\varphi_u$ y $\varphi_v$ son tangentes a ellas?
\respuesta[1.4cm]
\papel\ \textbf{{(c)}} Calcula el elemento de área $\|\varphi_u\times\varphi_v\|$ y, con él, el área de la superficie.
\respuesta[1.8cm]
\textbf{{(d)}} {c['sing']}
\respuesta[1.2cm]"""))

    # 9. Traslación
    c = d['tras']
    out.append(act(9, 'Una superficie de traslación', rf"""
Sean las curvas ${c['a']}$ y ${c['b']}$.

\papel\ \textbf{{(a)}} Calcula su punto de corte $P_0$, la parametrización $\varphi(u,v)=\alpha(u)+\beta(v)-P_0$ y una ecuación implícita de la superficie. ¿Qué superficie es?
\respuesta[2.6cm]
\papel\ \textbf{{(b)}} Calcula $\varphi_u\times\varphi_v$ y el plano tangente en $(u,v)={c['uv']}$.
\respuesta[2cm]
""" + gafas(c['link'], codigo=letra+'9', texto=rf"\menu{{Superficies}} $\to$ \menu{{Parametrizadas}} $\to$ \menu{{Traslación}}. Escribe $\alpha$ y $\beta$. Abre \menu{{Construcción}} y pulsa \menu{{▶ Generar la superficie}}: verás cómo se desplaza una curva a lo largo de la otra, y la aplicación muestra $P_0$ y $\varphi(u,v)$. Abre \menu{{Plano tangente}} para comprobar (b).") + r"""
\textbf{(c)} ¿Por qué se llama superficie \emph{de traslación}? Explícalo con lo que has visto en la construcción.
\respuesta[1.2cm]"""))

    # 10. Revolución
    c = d['rev']
    out.append(act(10, 'Una superficie de revolución', rf"""
Al girar alrededor del eje $z$ la curva ${c['alpha']}$, ${c['dom']}$, que es {c['que']}, se obtiene una superficie de revolución.

\papel\ \textbf{{(a)}} Escribe $\varphi(u,v)$ y una ecuación implícita de la superficie.
\respuesta[2cm]
\papel\ \textbf{{(b)}} Calcula $\varphi_u\times\varphi_v$ y el plano tangente en $(u,v)={c['uv']}$.
\respuesta[2.2cm]
""" + gafas(c['link'], codigo=letra+'10', texto=rf"\menu{{Superficies}} $\to$ \menu{{Parametrizadas}} $\to$ \menu{{Revolución}}. Escribe $x(u)$ y $z(u)$ de la generatriz. Abre \menu{{Construcción}} y pulsa \menu{{▶ Generar la superficie}} para verla girar. Abre \menu{{Plano tangente}} para comprobar (b).") + rf"""
\textbf{{(c)}} {c['pregunta']}
\respuesta[1.4cm]"""))

    # 11. Reglada
    c = d['reg']
    out.append(act(11, 'Una superficie reglada', rf"""
Sea la superficie reglada $\varphi(u,v)=\alpha(u)+v\,g(u)$ con ${c['alpha']}$ y ${c['g']}$.

\papel\ \textbf{{(a)}} Escribe $\varphi(u,v)$ y comprueba que sus puntos cumplen ${c['eq']}$.
\respuesta[2.2cm]
\papel\ \textbf{{(b)}} ¿Qué recta de la superficie (generatriz) pasa por ${c['punto']}$? Calcula $\varphi_u\times\varphi_v$ en ese punto. ¿Está la generatriz contenida en el plano tangente?
\respuesta[2.2cm]
""" + gafas(c['link'], codigo=letra+'11', texto=rf"\menu{{Superficies}} $\to$ \menu{{Parametrizadas}} $\to$ \menu{{Regladas}}. Escribe $\alpha$ y $g$. Abre \menu{{Construcción}} y pulsa \menu{{▶ Generar la superficie}}: verás la superficie formada por rectas. Con \menu{{Plano tangente}} y \menu{{Curvas coordenadas}} comprueba (b): la generatriz es la curva $u=u_0$.") + rf"""
\textbf{{(c)}} {c['extra']}
\respuesta[1.2cm]"""))

    out.append(CIERRE)
    return '\n'.join(out)


if __name__ == '__main__':
    for L in 'ABC':
        with open(f'modelo_{L}.tex', 'w', encoding='utf-8') as fh:
            fh.write(modelo(L))
        print('modelo_' + L + '.tex')
    import json
    with open('../docs/actividades.mjs', 'w', encoding='utf-8') as fh:
        fh.write('// Generado por taller/generar_modelos.py: enlaces cortos ?act=… de las actividades de los cuadernos\n')
        fh.write('export const ACTIVIDADES=' + json.dumps(ACTS, ensure_ascii=False, indent=1) + ';\n')
    print('../docs/actividades.mjs', len(ACTS))
