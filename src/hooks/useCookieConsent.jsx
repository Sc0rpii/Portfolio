import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { applyConsent } from "../utils/consentServices";

const STORAGE_KEY = "cookie-consent";
const CONSENT_DURATION_MS = 180 * 24 * 60 * 60 * 1000; // 6 months, matches the Privacy Policy.

function readStoredConsent() {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);

        if (!raw) {
            return null;
        }

        const parsed = JSON.parse(raw);

        if (parsed?.status !== "accepted" && parsed?.status !== "rejected") {
            return null;
        }

        if (typeof parsed.timestamp !== "number" || Date.now() - parsed.timestamp > CONSENT_DURATION_MS) {
            return null;
        }

        return parsed.status;
    } catch {
        return null;
    }
}

function writeStoredConsent(status) {
    try {
        window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ status, timestamp: Date.now() }),
        );
    } catch {
        // Consent still applies for the current session when storage is unavailable.
    }
}

const CookieConsentContext = createContext(null);

export function CookieConsentProvider({ children }) {
    // Stored consent is read after mount so the prerendered HTML (rendered without
    // storage) matches the first client render and the banner never ships in it.
    const [consent, setConsent] = useState(null);
    const [isPromptOpen, setIsPromptOpen] = useState(false);
    const [isPromptRequested, setIsPromptRequested] = useState(false);
    // The GA side effects wait until the stored choice has been read, otherwise the
    // initial `null` would be treated as "no consent" and wipe cookies of an accepted visitor.
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        const storedConsent = readStoredConsent();
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setConsent(storedConsent);
        setIsPromptOpen(storedConsent === null);
        setIsReady(true);
    }, []);

    // Keep every open tab in sync: the `storage` event only fires in the *other* tabs,
    // so a change made here never loops back into this tab.
    useEffect(() => {
        const handleStorage = (event) => {
            if (event.key !== null && event.key !== STORAGE_KEY) {
                return;
            }

            const nextConsent = readStoredConsent();
            setConsent(nextConsent);
            setIsPromptOpen(nextConsent === null);
            setIsPromptRequested(false);
        };

        window.addEventListener("storage", handleStorage);

        return () => window.removeEventListener("storage", handleStorage);
    }, []);

    useEffect(() => {
        if (!isReady) {
            return;
        }

        // Starts the tracking services only when accepted; otherwise stops them
        // and removes what they stored (never chosen, rejected, revoked or expired).
        applyConsent(consent);
    }, [consent, isReady]);

    const acceptCookies = useCallback(() => {
        writeStoredConsent("accepted");
        setConsent("accepted");
        setIsPromptOpen(false);
        setIsPromptRequested(false);
    }, []);

    const rejectCookies = useCallback(() => {
        writeStoredConsent("rejected");
        setConsent("rejected");
        setIsPromptOpen(false);
        setIsPromptRequested(false);
    }, []);

    const openPreferences = useCallback(() => {
        setIsPromptOpen(true);
        setIsPromptRequested(true);
    }, []);

    const dismissPrompt = useCallback(() => {
        setIsPromptRequested(false);
    }, []);

    const value = useMemo(
        () => ({ consent, isPromptOpen, isPromptRequested, acceptCookies, rejectCookies, openPreferences, dismissPrompt }),
        [consent, isPromptOpen, isPromptRequested, acceptCookies, rejectCookies, openPreferences, dismissPrompt],
    );

    return (
        <CookieConsentContext.Provider value={value}>
            {children}
        </CookieConsentContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCookieConsent() {
    const context = useContext(CookieConsentContext);

    if (!context) {
        throw new Error("useCookieConsent must be used within a CookieConsentProvider");
    }

    return context;
}
