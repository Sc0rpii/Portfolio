import { resolveMeasurementId } from "./gaEnvironment";

// Null during prerendering and on any host that has no ID configured for it.
const GA_MEASUREMENT_ID =
    typeof window === "undefined"
        ? null
        : resolveMeasurementId(window.location.hostname, {
              productionId: import.meta.env.VITE_GA_MEASUREMENT_ID,
              testId: import.meta.env.VITE_GA_TEST_MEASUREMENT_ID,
          });

const GA_SCRIPT_ID = "ga-gtag-script";

// 30 days, in seconds. The cookie is not renewed on every visit (cookie_update: false),
// so a returning visitor after 30 days is counted as a new user.
const GA_COOKIE_EXPIRES_SECONDS = 30 * 24 * 60 * 60;
const GA_CONFIG = {
    cookie_expires: GA_COOKIE_EXPIRES_SECONDS,
    cookie_update: false,
};

// GA4 writes its cookies on the registrable domain ("cookie_domain: auto"), so a visit
// on www.mirkofreschi.com creates them on .mirkofreschi.com. This is the only
// parent domain the project controls and is the one cleared explicitly.
const COOKIE_ROOT_DOMAIN = "mirkofreschi.com";

// Whether gtag.js was already bootstrapped in this page lifetime, and whether
// GA is currently allowed to send hits. Running code cannot be unloaded, so the
// instance is reused instead of being injected a second time.
let isInitialised = false;
let isEnabled = false;

function getDisableFlagName() {
    return `ga-disable-${GA_MEASUREMENT_ID}`;
}

// "_ga", "_gid" and any "_ga_<ID>". Not tied to the configured ID: a host without one
// still has to remove the cookie left by another host or by an earlier setup.
const GA_COOKIE_NAME = /^(_ga(_[A-Z0-9]+)?|_gid)$/;

// GA reads this flag on every call and drops hits when it is true.
// It is the primary stop mechanism: it takes effect immediately.
export function disableGoogleAnalytics() {
    if (typeof window === "undefined") {
        return;
    }

    isEnabled = false;
    if (GA_MEASUREMENT_ID) {
        window[getDisableFlagName()] = true;
    }

    // Removing the node does not stop a gtag.js instance that already ran;
    // it only keeps the DOM consistent with the consent state.
    document.getElementById(GA_SCRIPT_ID)?.remove();
}

export function loadGoogleAnalytics() {
    if (typeof window === "undefined" || !GA_MEASUREMENT_ID || isEnabled) {
        return;
    }

    isEnabled = true;
    window[getDisableFlagName()] = false;

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function gtag() {
        window.dataLayer.push(arguments);
    };

    if (isInitialised) {
        // Re-acceptance in the same session: the gtag.js instance is still alive,
        // so a new config call produces the page_view for the current page.
        window.gtag("config", GA_MEASUREMENT_ID, GA_CONFIG);
        return;
    }

    isInitialised = true;
    window.gtag("js", new Date());
    window.gtag("config", GA_MEASUREMENT_ID, GA_CONFIG);

    const script = document.createElement("script");
    script.id = GA_SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
    document.head.appendChild(script);
}

// Domain attributes under which the GA cookies may have been created.
function getCookieDomainCandidates(hostname) {
    const isProjectDomain =
        hostname === COOKIE_ROOT_DOMAIN || hostname.endsWith(`.${COOKIE_ROOT_DOMAIN}`);

    if (isProjectDomain) {
        return [COOKIE_ROOT_DOMAIN, `.${COOKIE_ROOT_DOMAIN}`, hostname, `.${hostname}`];
    }

    // localhost, preview deployments, etc.: only the current host.
    return [hostname, `.${hostname}`];
}

// Deletes only the cookies GA4 creates. A cookie can only be removed by matching its
// domain and path, so each plausible domain is tried.
export function clearGoogleAnalyticsCookies() {
    if (typeof document === "undefined") {
        return;
    }

    const existing = new Set(
        document.cookie
            .split(";")
            .map((cookie) => cookie.split("=")[0]?.trim())
            .filter(Boolean),
    );
    const names = [...existing].filter((name) => GA_COOKIE_NAME.test(name));

    if (names.length === 0) {
        return;
    }

    const domains = getCookieDomainCandidates(window.location.hostname);
    const expired = "expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=/";

    names.forEach((name) => {
        document.cookie = `${name}=; ${expired}`; // host-only cookie
        domains.forEach((domain) => {
            document.cookie = `${name}=; ${expired}; domain=${domain}`;
        });
    });
}

// Contract used by the consent layer (see consentServices.js): enable() runs only
// after consent, disable() must stop collection and remove what the service stored.
export const googleAnalyticsService = {
    id: "ga4",
    enable: loadGoogleAnalytics,
    disable() {
        disableGoogleAnalytics();
        clearGoogleAnalyticsCookies();
    },
};
