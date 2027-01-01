/* Le geste « retour » d'Android : il remonte d'un écran au lieu de fermer l'application.
   L'historique du navigateur garde autant d'entrées que d'écrans ouverts au-dessus d'Aujourd'hui. */

/** `depth()` : nombre d'écrans ouverts ; `pop()` : en ferme un. Renvoie `sync`, à appeler après chaque changement d'écran. */
export function backButton({ depth, pop, win = window }) {
  const { history } = win;
  const entries = () => history.state?.nkap || 0;
  let moving = false; // un retour demandé par nous est en cours

  function sync() {
    if (moving) return;
    const want = depth();
    while (entries() < want) history.pushState({ nkap: entries() + 1 }, '');
    if (entries() > want) {
      moving = true;
      history.go(want - entries());
    }
  }

  win.addEventListener('popstate', () => {
    if (moving) moving = false;
    else while (depth() > entries()) pop();
    sync();
  });
  return sync;
}
