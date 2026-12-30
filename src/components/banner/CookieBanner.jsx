import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { useCookieConsent } from "../../hooks/useCookieConsent";
import { getLocaleFromPathname, localizePath, stripLocaleFromPathname } from "../../utils/locale";

function CookieBanner() {
    const { t } = useTranslation();
    const { isPromptOpen: isPromptPending, isPromptRequested, saveError, areTabsNotified, acceptCookies, rejectCookies, closeAfterSaveError, dismissPrompt } = useCookieConsent();
    const { pathname } = useLocation();
    // On the policy page the banner stays hidden (no tracking until consent) unless explicitly reopened.
    const isPrivacyPage = stripLocaleFromPathname(pathname) === "/privacy-policy";
    const isPromptOpen = isPromptPending && (!isPrivacyPage || isPromptRequested);
    const dialogRef = useRef(null);

    useEffect(() => {
        // Always reset on close: prerendered HTML may carry a stale overflow lock.
        document.body.style.overflow = isPromptOpen ? "hidden" : "";

        if (isPromptOpen) {
            // Focus the dialog itself so neither choice is pre-focused.
            dialogRef.current?.focus();
        }

        return () => {
            document.body.style.overflow = "";
        };
    }, [isPromptOpen]);

    const handleKeyDown = (event) => {
        if (event.key !== "Tab") {
            return;
        }

        const focusableElements = dialogRef.current?.querySelectorAll(
            'a[href], button:not([disabled])',
        );
        const firstElement = focusableElements?.[0];
        const lastElement = focusableElements?.[focusableElements.length - 1];

        if (!firstElement || !lastElement) {
            return;
        }

        if (event.shiftKey && document.activeElement === firstElement) {
            event.preventDefault();
            lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
            event.preventDefault();
            firstElement.focus();
        }
    };

    if (!isPromptOpen) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 flex items-center justify-center p-4 overflow-y-auto z-9999 bg-black/75 backdrop-blur-sm sm:p-6"
            role="presentation"
        >
            <section
                ref={dialogRef}
                aria-describedby="cookie-banner-description"
                aria-labelledby="cookie-banner-title"
                aria-modal="true"
                onKeyDown={handleKeyDown}
                role="dialog"
                tabIndex={-1}
                className="w-full max-w-xl p-5 outline-none border shadow-2xl rounded-card border-border bg-surface sm:p-8"
            >
                <h2 id="cookie-banner-title" className="text-2xl font-semibold text-primary font-display sm:text-3xl">
                    {t("cookie.title")}
                </h2>

                <p id="cookie-banner-description" className="mt-4 text-sm leading-6 font-body sm:text-base">
                    {t("cookie.body")}
                </p>
                <p className="mt-3 text-sm leading-6 font-body sm:text-base">
                    {t("cookie.privacy")}
                    <Link
                        to={localizePath("/privacy-policy", getLocaleFromPathname(pathname))}
                        className="font-semibold underline transition-colors text-primary underline-offset-4 hover:text-heading"
                    >
                        Privacy &amp; Cookie Policy
                    </Link>
                </p>

                {isPrivacyPage && (
                    <button
                        type="button"
                        onClick={dismissPrompt}
                        className="mt-4 text-sm underline transition-colors font-display underline-offset-4 hover:text-primary"
                    >
                        {t("cookie.close")}
                    </button>
                )}

                {saveError && (
                    <div role="alert" className="mt-4">
                        <p className="text-sm font-semibold leading-6 text-heading font-body sm:text-base">
                            {t(`cookie.${saveError}`)}
                        </p>
                        {saveError !== "saveError" && (
                            <p className="mt-2 text-sm leading-6 font-body sm:text-base">
                                {t(areTabsNotified ? "cookie.otherTabsNotified" : "cookie.closeOtherTabs")}
                            </p>
                        )}
                        <button
                            type="button"
                            onClick={closeAfterSaveError}
                            className="mt-2 text-sm underline transition-colors font-display underline-offset-4 hover:text-primary"
                        >
                            {t("cookie.continueWithout")}
                        </button>
                    </div>
                )}

                <div className="flex flex-col gap-3 mt-6 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={rejectCookies}
                        className="w-full rounded-button border border-border px-5 py-3 font-semibold text-heading font-heading transition-colors hover:border-primary focus-visible:outline-offset-4 sm:w-auto"
                    >
                        {t("cookie.reject")}
                    </button>
                    <button
                        type="button"
                        onClick={acceptCookies}
                        className="w-full rounded-button bg-primary px-5 py-3 font-semibold text-background font-heading transition-transform hover:-translate-y-0.5 focus-visible:outline-offset-4 sm:w-auto"
                    >
                        {t("cookie.button")}
                    </button>
                </div>
            </section>
        </div>
    );
}

export default CookieBanner;
