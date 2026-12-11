(() => {
    const isProfile = url => /^\/oliver-stille(?:\/|$)/.test(new URL(url, location.href).pathname);
    const crossesProfile = (from, to) => from && to && new URL(from, location.href).origin === location.origin &&
        isProfile(from) !== isProfile(to);

    if (crossesProfile(document.referrer, location.href)) {
        document.documentElement.setAttribute("data-stilledev-profile-entry", "");
    }

    function mark(transition, from, to) {
        if (transition?.types && crossesProfile(from, to)) {
            transition.types.add("oliver");
            // A second click or browser navigation can cancel a snapshot without affecting the destination.
            transition.ready.catch(() => {});
        }
    }

    window.addEventListener("pageswap", event => {
        mark(event.viewTransition, location.href, event.activation?.entry?.url);
    });
    window.addEventListener("pagereveal", event => {
        mark(event.viewTransition, window.navigation?.activation?.from?.url, location.href);
    });
})();
