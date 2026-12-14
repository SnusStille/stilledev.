(() => {
    const isProfile = url => /^\/oliver-stille(?:\/|$)/.test(new URL(url, location.href).pathname);
    const crossesProfile = (from, to) => from && to && new URL(from, location.href).origin === location.origin &&
        isProfile(from) !== isProfile(to);

    if (crossesProfile(document.referrer, location.href)) {
        document.documentElement.setAttribute("data-stilledev-profile-entry", "");
    }

    function mark(transition, from, to) {
        // A browser may abort a cross-document transition even on routes that
        // do not opt in. Always consume that rejection, not just Labs entries.
        transition?.ready?.catch(() => {});
        if (transition?.types && crossesProfile(from, to)) {
            transition.types.add("oliver");
        }
    }

    window.addEventListener("pageswap", event => {
        mark(event.viewTransition, location.href, event.activation?.entry?.url);
    });
    window.addEventListener("pagereveal", event => {
        mark(event.viewTransition, window.navigation?.activation?.from?.url, location.href);
    });
})();
