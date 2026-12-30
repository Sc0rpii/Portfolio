import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { applyConsent, needsReloadToEnable } from "../utils/consentServices";
import {
    CONSENT_DURATION_MS,
    CONSENT_STORAGE_KEY as STORAGE_KEY,
    clearRejectionCookie,
    hasRejectionCookie,
    isValidAcceptance,
    writeRejectionCookie,
} from "../utils/consentStorage";

// Tells the other open tabs about a rejection, even when storage cannot be written.
const CHANNEL_NAME = "cookie-consent";
const COOKIE_CHECK_MS = 1000;

function openChannel() {
    try {
        return new BroadcastChannel(CHANNEL_NAME);
    } catch {
        return null;
    }
}

// True if the message was handed to the channel; delivery is not acknowledged.
function announceRejection(channel, error) {
    if (!channel) {
        return false;
    }

    try {
        channel.postMessage({ type: "rejected", error });
        return true;
    } catch {
        return false;
    }
}

function readStoredConsent() {
    // A rejection that localStorage could not store prevails over what it still holds.
    if (hasRejectionCookie()) {
        return "rejected";
    }

    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);

        if (!raw) {
            return null;
        }

        const parsed = JSON.parse(raw);

        if (parsed?.status === "accepted") {
            return isValidAcceptance(parsed) ? parsed.status : null;
        }

        if (parsed?.status !== "rejected") {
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

// True only if the choice can be read back exactly as written.
function writeStoredConsent(status) {
    const record = JSON.stringify({ status, timestamp: Date.now() });

    try {
        window.localStorage.setItem(STORAGE_KEY, record);
        return window.localStorage.getItem(STORAGE_KEY) === record;
    } catch {
        // Consent still applies for the current session when storage is unavailable.
        return false;
    }
}

// Returns null when a rejection will survive a reload, otherwise the message to show.
// If localStorage cannot save it, a cookie does and the old acceptance is removed.
function persistRejection() {
    if (writeStoredConsent("rejected") || readStoredConsent() === "rejected") {
        return null;
    }

    const hasCookie = writeRejectionCookie();

    try {
        window.localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Checked below.
    }

    if (hasCookie) {
        return null;
    }

    try {
        if (!isValidAcceptance(JSON.parse(window.localStorage.getItem(STORAGE_KEY)))) {
            return "rejectNotSaved";
        }
    } catch {
        // Storage cannot be read: the removal is not confirmed.
    }

    return "rejectNotRemoved";
}

const CookieConsentContext = createContext(null);

export function CookieConsentProvider({ children }) {
    // Stored consent is read after mount so the prerendered HTML (rendered without
    // storage) matches the first client render and the banner never ships in it.
    const [consent, setConsent] = useState(null);
    const [isPromptOpen, setIsPromptOpen] = useState(false);
    const [isPromptRequested, setIsPromptRequested] = useState(false);
    // Translation key of a choice that could not be saved, shown in the banner.
    const [saveError, setSaveError] = useState(null);
    // Set when the block must stay in this page: the choice was not saved here, or it
    // changed in another tab. A reload could lose the message or restore an old acceptance.
    const [keepPage, setKeepPage] = useState(false);
    const [areTabsNotified, setAreTabsNotified] = useState(false);
    const channelRef = useRef(null);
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

    // Keep every open tab in sync. The `storage` and channel events only fire in the
    // *other* tabs, so a change made here never loops back into this tab.
    useEffect(() => {
        const handleStorage = (event) => {
            if (event.key !== null && event.key !== STORAGE_KEY) {
                return;
            }

            const nextConsent = readStoredConsent();

            // Accepted in another tab while this one is blocked by a revocation.
            if (nextConsent === "accepted" && needsReloadToEnable()) {
                window.location.reload();
                return;
            }

            setKeepPage(nextConsent !== "accepted");
            setConsent(nextConsent);
            setIsPromptOpen(nextConsent === null);

            // A removed choice may come with the message of an unsaved rejection.
            if (nextConsent !== null) {
                setSaveError(null);
                setIsPromptRequested(false);
            }
        };

        // Sent by the tab where the visitor rejected: stop now, whatever storage holds.
        const handleMessage = ({ data }) => {
            if (data?.type !== "rejected") {
                return;
            }

            setKeepPage(true);
            setConsent("rejected");
            setSaveError(data.error);
            setAreTabsNotified(true);
            setIsPromptOpen(data.error !== null);
            setIsPromptRequested(data.error !== null);
        };

        // A rejection kept in the cookie is also noticed on return to the tab and, without
        // a channel, by checking it periodically.
        const handleReturn = () => {
            if (hasRejectionCookie()) {
                setKeepPage(true);
                setConsent("rejected");
            }
        };

        const channel = openChannel();
        channelRef.current = channel;

        let cookieCheck;

        if (channel) {
            channel.onmessage = handleMessage;
        } else {
            cookieCheck = window.setInterval(handleReturn, COOKIE_CHECK_MS);
        }

        window.addEventListener("storage", handleStorage);
        window.addEventListener("focus", handleReturn);
        window.addEventListener("pageshow", handleReturn);

        return () => {
            window.removeEventListener("storage", handleStorage);
            window.removeEventListener("focus", handleReturn);
            window.removeEventListener("pageshow", handleReturn);
            window.clearInterval(cookieCheck);
            channel?.close();
            channelRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (!isReady) {
            return;
        }

        // Starts the tracking services only when accepted; otherwise stops them
        // and removes what they stored (never chosen, rejected, revoked or expired).
        applyConsent(consent, { canReload: !keepPage });
    }, [consent, isReady, keepPage]);

    const acceptCookies = useCallback(() => {
        const isSaved = writeStoredConsent("accepted");

        // Only a saved acceptance lifts a rejection kept in the cookie.
        if (isSaved) {
            clearRejectionCookie();
        }

        // After a revocation without reload, or while the rejection cookie remains: reload
        // if the new choice will survive it, otherwise say that tracking stays off.
        if (needsReloadToEnable() || hasRejectionCookie()) {
            if (isSaved && readStoredConsent() === "accepted") {
                window.location.reload();
            } else {
                setSaveError("saveError");
            }

            return;
        }

        setSaveError(null);
        setKeepPage(false);
        setConsent("accepted");
        setIsPromptOpen(false);
        setIsPromptRequested(false);
    }, []);

    const rejectCookies = useCallback(() => {
        const error = persistRejection();

        setAreTabsNotified(announceRejection(channelRef.current, error));

        setSaveError(error);
        setKeepPage(error !== null);
        setConsent("rejected");

        // The banner stays open until the visitor has seen that the choice was not saved.
        if (error === null) {
            setIsPromptOpen(false);
            setIsPromptRequested(false);
        }
    }, []);

    const closeAfterSaveError = useCallback(() => {
        setSaveError(null);
        setIsPromptOpen(false);
        setIsPromptRequested(false);
    }, []);

    const openPreferences = useCallback(() => {
        setSaveError(null);
        setIsPromptOpen(true);
        setIsPromptRequested(true);
    }, []);

    const dismissPrompt = useCallback(() => {
        setIsPromptRequested(false);
    }, []);

    const value = useMemo(
        () => ({ consent, isPromptOpen, isPromptRequested, saveError, areTabsNotified, acceptCookies, rejectCookies, closeAfterSaveError, openPreferences, dismissPrompt }),
        [consent, isPromptOpen, isPromptRequested, saveError, areTabsNotified, acceptCookies, rejectCookies, closeAfterSaveError, openPreferences, dismissPrompt],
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
