import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom";
import testimonialIcon from "../../assets/icon/TestimonialIcon.svg"
import star from "../../assets/icon/star.svg"
import { Link, useLocation } from "react-router-dom";
import { getLocaleFromPathname, localizePath } from "../../utils/locale";

function CardReviews({description, vote, clientType, work, projectId}){
    const {t} = useTranslation();
    const { pathname } = useLocation();
    const rating = Math.min(5, Math.max(0, Number(vote) || 0));
    const descriptionRef = useRef(null);
    const [isExpanded, setIsExpanded] = useState(false);
    const [hasOverflow, setHasOverflow] = useState(false);
    // The line clamp returns only once the closing animation has finished.
    const [isClamped, setIsClamped] = useState(true);
    const animationRef = useRef(null);
    const formattedRating = new Intl.NumberFormat(getLocaleFromPathname(pathname)).format(rating);

    const toggle = () => {
        const element = descriptionRef.current;
        const from = element.getBoundingClientRect().height;
        const expand = !isExpanded;

        animationRef.current?.cancel();
        flushSync(() => {
            setIsExpanded(expand);
            setIsClamped(false);
        });

        // Closed height is six lines at the current text size.
        const to = expand
            ? element.scrollHeight
            : Math.min(element.scrollHeight, 6 * parseFloat(getComputedStyle(element).lineHeight));
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const animation = element.animate(
            [{ maxHeight: `${from}px` }, { maxHeight: `${to}px` }],
            {
                duration: reduceMotion ? 0 : 500,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                // Holds the closed height until the line clamp is back.
                fill: expand ? "none" : "forwards",
            }
        );
        animationRef.current = animation;
        if (!expand) {
            animation.onfinish = () => {
                flushSync(() => setIsClamped(true));
                animation.cancel();
            };
        }
    };

    useEffect(() => {
        const element = descriptionRef.current;

        if (!element || !isClamped) return;

        const checkOverflow = () => {
            setHasOverflow(element.scrollHeight > element.clientHeight + 1);
        };

        checkOverflow();
        const observer = new ResizeObserver(checkOverflow);
        observer.observe(element);

        // A late web font can change the line count without resizing the clamped box.
        let active = true;
        const { fonts } = document;
        fonts?.ready.then(() => {
            if (active) checkOverflow();
        });
        fonts?.addEventListener("loadingdone", checkOverflow);

        return () => {
            active = false;
            observer.disconnect();
            fonts?.removeEventListener("loadingdone", checkOverflow);
        };
    }, [description, isClamped]);

    return(
    <article className={`testimonial-card flex basis-[88%] max-w-sm shrink-0 snap-start flex-col items-start gap-5 overflow-hidden border border-border p-5 rounded-card sm:basis-auto sm:gap-6 sm:p-8 min-h-107.5 sm:min-h-110`}>
        <img src={testimonialIcon} alt="" />
        <div className="flex flex-row gap-3 items-center" role="img" aria-label={t("reviews.rating", { rating: formattedRating })}>
            {Array.from({ length: 5 }, (_, index) => {
                const fill = Math.min(1, Math.max(0, rating - index));
                return (
                    <span key={index} className="relative block h-7.25 w-7.5" aria-hidden="true">
                        <svg className="absolute inset-0" width="30" height="29" viewBox="0 0 30 29" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M5.7375 28.5L8.175 17.9625L0 10.875L10.8 9.9375L15 0L19.2 9.9375L30 10.875L21.825 17.9625L24.2625 28.5L15 22.9125L5.7375 28.5Z" fill="none" stroke="#FF8A1F" strokeWidth="1.5" strokeLinejoin="round"/>
                        </svg>
                        <span className="absolute inset-y-0 left-0 block overflow-hidden" style={{ width: `${fill * 100}%` }}>
                            <img className="max-w-none" src={star} alt="" />
                        </span>
                    </span>
                );
            })}
        </div>
        <div className="relative w-full">
            <p
                ref={descriptionRef}
                className={`overflow-hidden text-base font-body text-body ${isClamped ? "line-clamp-6" : ""}`}
            >
                {t(description)}
            </p>
        </div>
        {hasOverflow && (
            <button
                type="button"
                className="font-body text-base font-bold text-accent transition-opacity hover:opacity-75"
                aria-expanded={isExpanded}
                onClick={toggle}
            >
                {t(isExpanded ? "reviews.showLess" : "reviews.showMore")}
            </button>
        )}
        <div className="mt-auto">
            {clientType && <p className="text-base font-body text-body">{clientType}</p>}
            <p className="min-h-12 text-base font-body text-body font-bold">
                {projectId ? (
                    <Link
                        to={localizePath(`/project/${projectId}`, getLocaleFromPathname(pathname))}
                        className="underline decoration-primary underline-offset-4 transition-[color,text-shadow] duration-200 hover:text-primary hover:[text-shadow:0_0_14px_var(--color-primary)]"
                    >
                        {t("reviews.project", { project: t(work) })}
                    </Link>
                ) : (
                    t("reviews.work", { work: t(work) })
                )}
            </p>
        </div>
    </article>
    );
}

export default CardReviews;
