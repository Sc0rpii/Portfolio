// Stored consent: shared by the consent hook and the revocation flow.
export const CONSENT_STORAGE_KEY = "cookie-consent";
export const CONSENT_DURATION_MS = 180 * 24 * 60 * 60 * 1000; // 6 months, matches the Privacy Policy.

// An acceptance is valid only with a numeric timestamp that is not in the future
// and is less than CONSENT_DURATION_MS old.
export function isValidAcceptance(record) {
    if (record?.status !== "accepted" || typeof record.timestamp !== "number") {
        return false;
    }

    const age = Date.now() - record.timestamp;

    return age >= 0 && age < CONSENT_DURATION_MS;
}

// Fallback for a rejection that localStorage cannot store. While present it
// prevails over any stored acceptance; a saved acceptance removes it.
const REJECTION_COOKIE = "cookie-consent-rejected";

export function hasRejectionCookie() {
    try {
        return document.cookie.split(";").some((part) => part.trim() === `${REJECTION_COOKIE}=1`);
    } catch {
        return false;
    }
}

function setRejectionCookie(value, maxAgeSeconds) {
    try {
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${REJECTION_COOKIE}=${value}; Max-Age=${maxAgeSeconds}; Path=/; SameSite=Lax${secure}`;
    } catch {
        // Callers read the cookie back.
    }
}

// True only if the cookie can be read back.
export function writeRejectionCookie() {
    setRejectionCookie("1", CONSENT_DURATION_MS / 1000);
    return hasRejectionCookie();
}

export function clearRejectionCookie() {
    setRejectionCookie("", 0);
}
