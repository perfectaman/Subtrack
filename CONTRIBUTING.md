# Contribuer

1. Ouvrez une issue avant un changement important, pour s'accorder sur l'approche.
2. Suivez [le guide de développement](docs/developpement.md).
3. Ajoutez un test pour chaque règle métier nouvelle ou corrigée.
4. Vérifiez que `lint`, `typecheck`, `test`, `test:e2e` et `build` réussissent.

Règles du projet :

- Aucun bouton sans effet, aucune donnée inventée à l'écran.
- Une prévision n'est jamais présentée comme une dépense réelle.
- Une résiliation n'est jamais affichée sans confirmation du fournisseur.
- L'interface est en français. Le code est en anglais, les commentaires en français.
- Aucune donnée financière personnelle dans les issues, les captures ou les tests.
