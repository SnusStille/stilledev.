(() => {
    const isProfile = url => /^\/oliver-stille(?:\/|$)/.test(new URL(url, location.href).pathname);
    function mark(transition, from, to) {
        if (transition?.types && from && to && isProfile(from) !== isProfile(to)) {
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
