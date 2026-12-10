export const embeddedPortfolio = /^\/oliver-experience(?:\/|$)/.test(window.location.pathname) &&
  window.parent !== window;

export function notifyScene(type: string, detail: Record<string, unknown> = {}) {
  if (embeddedPortfolio) window.parent.postMessage({ type, ...detail }, window.location.origin);
}

export function sceneMusic() {
  const parent = window.parent as Window & {
    StilledevMusic?: { activate(): void; toggle(): void; isPlaying(): boolean };
  };
  return embeddedPortfolio ? parent.StilledevMusic : undefined;
}
