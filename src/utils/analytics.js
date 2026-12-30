import { CONSENT_STORAGE_KEY, hasRejectionCookie, isValidAcceptance } from "./consentStorage";

// GA4 is delivered through Google Tag Manager. The measurement ID is configured
// inside the container; the code needs it only for the opt-out flag and cookies.
export const GA_MEASUREMENT_ID =
    import.meta.env.VITE_GA_MEASUREMENT_ID?.trim() || "G-ZZX7MYJ9E7";

export const GTM_CONTAINER_ID =
    import.meta.env.VITE_GTM_ID?.trim() || "GTM-KNSJ2TG5";

const GTM_SCRIPT_ID = "gtm-script";

// GTM is loaded on the production site only: localhost and preview deployments
// never request it.
const TRACKING_HOSTNAMES = ["mirkofreschi.com", "www.mirkofreschi.com"];

// Added to the page on revocation: the Google libraries already in memory cannot
// be unloaded, so their requests are blocked until the reload removes them.
const REVOCATION_POLICY =
    "connect-src 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; frame-src 'self'; worker-src 'self'";

// GA4 writes its cookies on the registrable domain ("cookie_domain: auto"), so a visit
// on www.mirkofreschi.com creates them on .mirkofreschi.com. This is the only
// parent domain the project controls and is the one cleared explicitly.
const COOKIE_ROOT_DOMAIN = "mirkofreschi.com";

// Whether gtm.js was injected in this page lifetime, whether the revocation block
// is in place, whether tracking is currently allowed, and the last path reported
// as a page view.
let isLoaded = false;
let isBlocked = false;
let isEnabled = false;
let lastTrackedPath = null;

function setDisableFlag(value) {
    window[`ga-disable-${GA_MEASUREMENT_ID}`] = value;
}

function getGoogleAnalyticsCookieNames() {
    return ["_ga", `_ga_${GA_MEASUREMENT_ID.replace(/^G-/, "")}`, "_gid"];
}

// Consent Mode commands read the arguments object, not an array.
function gtag() {
    window.dataLayer.push(arguments);
}

// Reports the current route once. A no-op without consent, so nothing is queued
// for later; query or hash changes on the same path are not new page views.
export function trackPageView() {
    if (typeof window === "undefined" || !isEnabled) {
        return;
    }

    const { pathname, href } = window.location;

    if (pathname === lastTrackedPath) {
        return;
    }

    lastTrackedPath = pathname;
    const location = new URL(href);
    location.hash = "";
    location.searchParams.delete("lang");

    window.dataLayer.push({
        event: "mf_page_view",
        page_location: location.href,
        page_title: document.title,
    });
}

// The revocation block cannot be lifted: only a new page can track again.
export function isTrackingBlocked() {
    return isBlocked;
}

export function loadTagManager() {
    if (typeof window === "undefined" || !TRACKING_HOSTNAMES.includes(window.location.hostname)) {
        return;
    }

    if (isEnabled || isBlocked) {
        return;
    }

    isEnabled = true;
    setDisableFlag(false);
    window.dataLayer = window.dataLayer || [];

    if (!isLoaded) {
        isLoaded = true;

        gtag("consent", "default", {
            analytics_storage: "granted",
            ad_storage: "denied",
            ad_user_data: "denied",
            ad_personalization: "denied",
        });
        window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });

        const script = document.createElement("script");
        script.id = GTM_SCRIPT_ID;
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_CONTAINER_ID)}`;
        document.head.appendChild(script);
    }

    trackPageView();
}

// True only if a reload is known not to find a valid acceptance: a rejection
// cookie prevails, or storage can be read and holds none. A failed read confirms
// nothing, while unreadable content is not a valid acceptance.
function isAcceptanceConfirmedGone() {
    if (hasRejectionCookie()) {
        return true;
    }

    let stored;

    try {
        stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    } catch {
        return false;
    }

    try {
        return !isValidAcceptance(JSON.parse(stored));
    } catch {
        return true;
    }
}

function blockGoogleRequests() {
    const policy = document.createElement("meta");
    policy.httpEquiv = "Content-Security-Policy";
    policy.content = REVOCATION_POLICY;
    document.head.appendChild(policy);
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

// Deletes only the cookies GA4 creates for this measurement ID. A cookie can only
// be removed by matching its domain and path, so each plausible domain is tried.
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
    const names = getGoogleAnalyticsCookieNames().filter((name) => existing.has(name));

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
    enable: loadTagManager,
    needsReload: isTrackingBlocked,
    disable({ canReload = true } = {}) {
        if (typeof window === "undefined") {
            return;
        }

        isEnabled = false;
        lastTrackedPath = null;
        setDisableFlag(true);

        if (isLoaded) {
            blockGoogleRequests();
            isBlocked = true;
            // Sent after the block: a loaded tag may react to a denied state
            // with cookieless requests.
            gtag("consent", "update", {
                analytics_storage: "denied",
                ad_storage: "denied",
                ad_user_data: "denied",
                ad_personalization: "denied",
            });
        }

        clearGoogleAnalyticsCookies();

        // Reloading drops the container from memory. Skipped if the caller has to
        // keep the page, or unless storage confirms that the reload cannot start
        // tracking again.
        if (canReload && isLoaded && isAcceptanceConfirmedGone()) {
            window.location.reload();
        }
    },
};
