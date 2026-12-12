# Papeterie YESIR DESIGN — fiche technique imprimeur

| Support | Format fini | Fond perdu | Fichier | Pages |
|---|---|---|---|---|
| Carte de visite | 85 × 55 mm | 3 mm (91 × 61 mm) | `carte-visite_IMPRESSION-CMJN.pdf` | 1 recto, 2 verso |
| Flyer agence | A5 148 × 210 mm | 3 mm (154 × 216 mm) | `flyer-agence-A5_IMPRESSION-CMJN.pdf` | 1 recto (noir), 2 verso (blanc) |
| Flyer restaurants | A5 148 × 210 mm | 3 mm (154 × 216 mm) | `flyer-restaurants-A5_IMPRESSION-CMJN.pdf` | recto seul |

- Fichiers **CMJN** pour l'offset ; les versions **RVB** servent aux imprimantes numériques qui préfèrent convertir elles-mêmes.
- Le fond perdu est inclus, sans traits de coupe. Marges de sécurité : 6 mm (carte), 10 mm (flyers).
- Polices incorporées dans les PDF (Bricolage Grotesque, Inter, IBM Plex Mono).

## Papier conseillé
- Carte : 350 g couché **mat**, pelliculage mat recto-verso (guide de marque : « matte black »). Option : vernis sélectif sur le logo.
- Flyers : 170 g couché mat ou satiné. Pelliculage inutile.

## Couleurs
- Noir YESIR #0B0B0D → noir enrichi. La conversion donne ~72/68/65/84 ; la charte demande **60/40/40/100**, à appliquer si l'imprimeur peut le faire.
- Bleu électrique #2A4DFF → la conversion donne ~81/69/0/0 ; charte : **84/70/0/0**. **Demander un BAT couleur** : ce bleu sort facilement violet ou terne.
- Grands aplats noirs : vérifier l'absence de traces / maculage (cartes empilées).

## QR codes (vérifiés : décodés sur les 6 PDF, aussi en basse résolution)
| Support | Lien | Ouvre |
|---|---|---|
| Carte | yesir-design-web.vercel.app/carte | la page Projets |
| Flyer agence | yesir-design-web.vercel.app/flyer | l'accueil |
| Flyer restaurants | yesir-design-web.vercel.app/resto | la page Restaurants |

Chaque lien est une redirection temporaire (`next.config.ts`) avec un marquage UTM : la destination peut changer sans réimprimer, et les statistiques montrent quel support amène des visites.
**Scanner un exemplaire du BAT avec un iPhone et un Android avant le tirage.**

## Contenu
Coordonnées et tarifs lus dans `src/content/business.ts` et `src/content/pricing.ts` au moment de la génération : si un prix change sur le site, relancer `node print/papeterie/source/build.mjs` avant de réimprimer.
