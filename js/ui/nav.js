/* Navigation partagée, sans dépendances circulaires : le shell et main.js enregistrent les actions. */

const handlers = {};

export const nav = {
  register(actions) {
    Object.assign(handlers, actions);
  },
  go: (tab) => handlers.go?.(tab),
  push: (viewFactory) => handlers.push?.(viewFactory),
  back: () => handlers.back?.(),
  restart: () => handlers.restart?.(),
};
