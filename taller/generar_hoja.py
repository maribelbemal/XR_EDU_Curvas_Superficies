"""Genera la hoja de referencia para «AR hoja» (A4 apaisado, cuatro marcadores ArUco).

Las posiciones y el tamaño deben coincidir con SHEET en docs/hoja.mjs.
Uso: python3 generar_hoja.py  (crea hoja_referencia.tex; compílalo con pdflatex)
"""
import re
from pathlib import Path

AQUI = Path(__file__).parent
SIDE = 50.0                                   # mm, lado del cuadrado negro
CENTERS = {0: (-105, 65), 1: (105, 65), 2: (105, -65), 3: (-105, -65)}

src = (AQUI / '../docs/vendor/aruco/aruco.js').read_text(encoding='utf8')
block = src[src.index('ARUCO_MIP_36h12'):]
codes = re.findall(r'0x[0-9a-f]+', block[:block.index(']')])
bits = [format(int(c, 16), '036b') for c in codes[:4]]

def marker(i):
    cx, cy = CENTERS[i]
    m = SIDE / 8
    x0, y0 = cx - SIDE / 2, cy + SIDE / 2          # esquina superior izquierda
    out = [f'\\fill[black] ({x0:.3f}mm,{y0 - SIDE:.3f}mm) rectangle ++({SIDE:.3f}mm,{SIDE:.3f}mm);']
    for r in range(6):
        for c in range(6):
            if bits[i][r * 6 + c] == '1':
                x = x0 + (c + 1) * m
                y = y0 - (r + 2) * m
                out.append(f'\\fill[white] ({x:.3f}mm,{y:.3f}mm) rectangle ++({m:.3f}mm,{m:.3f}mm);')
    return '\n'.join(out)

tex = r"""\documentclass{article}
\usepackage[a4paper,landscape,margin=0mm]{geometry}
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage{lmodern}
\usepackage{tikz}
\usetikzlibrary{arrows.meta}
\definecolor{ejex}{HTML}{D8343F}
\definecolor{ejey}{HTML}{1E9E5A}
\definecolor{xteal}{HTML}{9E1F24}
\pagestyle{empty}
\begin{document}
\begin{tikzpicture}[remember picture,overlay,shift={(current page.center)}]
%MARCADORES%
% cuadrícula suave y ejes
\begin{scope}
\clip (-70mm,-45mm) rectangle (70mm,58mm);
\draw[black!12,line width=.3pt] (-70mm,-50mm) grid[step=10mm] (70mm,60mm);
\end{scope}
\draw[ejex,line width=1.6pt,-{Stealth[length=4mm]}] (-70mm,0) -- (72mm,0) node[right=1mm,font=\sffamily\bfseries\Large] {$x$};
\draw[ejey,line width=1.6pt,-{Stealth[length=4mm]}] (0,-45mm) -- (0,60mm) node[above=.5mm,font=\sffamily\bfseries\Large] {$y$};
\fill[black] (0,0) circle (1.3mm);
\node[below left=1mm,font=\sffamily\large] at (0,0) {$O$};
% textos
\node[font=\sffamily\bfseries\color{xteal},align=center] at (0,92mm) {Curvas y superficies en realidad mixta \textperiodcentered{} Hoja de referencia};
\node[font=\sffamily\footnotesize,align=center,text width=150mm] at (0,-63mm) {Imprime la hoja a tamaño real (100\,\%, sin \guillemotleft Ajustar a la página\guillemotright) y comprueba que\\cada cuadrado negro mide 5\,cm. Déjala plana sobre la mesa, sin tapar los cuadrados.};
\node[font=\sffamily\footnotesize,align=center,text width=150mm] at (0,-77mm) {Abre \texttt{maribelbemal.github.io/XR\_EDU\_Curvas\_Superficies}, pulsa \textbf{AR hoja}\\y apunta con la cámara: la figura sale del punto $O$.};
\node[font=\sffamily\scriptsize,color=black!55] at (0,-96mm) {\textcopyright{} 2026 M. Isabel Berenguer \textperiodcentered{} Licencia CC BY-NC-SA 4.0};
\end{tikzpicture}
\end{document}
""".replace('%MARCADORES%', '\n'.join(marker(i) for i in range(4)))

(AQUI / 'hoja_referencia.tex').write_text(tex, encoding='utf8')
print('hoja_referencia.tex escrita')
