# Régénérer la papeterie

Depuis la racine du dépôt :

    node print/papeterie/source/build.mjs
    cd print/papeterie && for f in carte-visite flyer-agence-A5 flyer-restaurants-A5; do
      gs -q -o ${f}_IMPRESSION-CMJN.pdf -sDEVICE=pdfwrite -sColorConversionStrategy=CMYK \
        -dProcessColorModel=/DeviceCMYK -dPDFSETTINGS=/prepress ${f}_IMPRESSION-RVB.pdf; done

Prérequis : Node + Playwright (Chromium), Python 3 avec `segno` (QR), Ghostscript (CMJN).
Vérifier les QR : `zxing-cpp`, `opencv-python-headless`, `pypdfium2`.

- Logos : fichiers maîtres de `brand/logos` (jamais retapés).
- Polices (`fonts/`, licence OFL) : Bricolage Grotesque 600, Inter 400/500/600, IBM Plex Mono 500.
- Icônes : Lucide (`icons.json`, extrait de `lucide-react`).
- Textes, tailles et liens QR : en haut de chaque fonction `card()`, `flyerAgence()`, `flyerResto()`.
