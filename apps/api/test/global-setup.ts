export default function setup(): void {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('TEST_DATABASE_URL est obligatoire pour les tests e2e (voir docs/developpement.md).');
  }
  // Les tests vident les tables : on exige un nom explicite pour protéger la vraie base.
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('Le nom de la base de test doit se terminer par « _test ».');
  }
  process.env.DATABASE_URL = url;
}
