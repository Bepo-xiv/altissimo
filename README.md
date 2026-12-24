# Premier Souffle

Application web (PWA) pour débuter le saxophone alto, conçue pour l'iPad.

- `docs/` : l'application, servie telle quelle par GitHub Pages. Aucune compilation.
- `blender/build_sax.py` : modèle 3D paramétrique.
- `tests/` : doigtés, morceaux, parcours et détection de hauteur.

## Commandes

```
node --test tests/*.test.mjs
node tests/serve.mjs            # http://localhost:8137/?nosw
blender --background --factory-startup --python blender/build_sax.py -- . --rendus --icones
```

`?nosw` désactive le cache hors ligne pendant le développement. **À chaque publication, changez `VERSION` dans `docs/sw.js`**, sinon les appareils gardent l'ancienne version.

## Mise en ligne

GitHub › Settings › Pages › Deploy from a branch › `main` / `docs`. Sur l'iPad, ouvrez l'adresse dans Safari, puis Partager › Sur l'écran d'accueil.

## Sources

Doigtés vérifiés avec [The Woodwind Fingering Guide](https://www.wfg.woodwind.org/sax/). 3D : [three.js](https://threejs.org) (MIT). Morceaux du domaine public, sauf « Blues du premier souffle », original.
