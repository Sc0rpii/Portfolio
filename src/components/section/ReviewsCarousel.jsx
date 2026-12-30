import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import CardReviews from "../card/CardReviews";
import { reviewsData } from "../../data/reviewsData";
import { allProjects } from "../../data/projects";

// A review stays hidden while its project is still being revised.
const visibleReviews = reviewsData.filter(
    (review) => !allProjects.some((project) => project.id === review.projectId && project.inReview),
);

function ArrowButton({ label, disabled, onClick, path }) {
    return (
        <button
            type="button"
            className="flex items-center justify-center size-10 border rounded-full border-border text-heading transition-colors hover:border-accent aria-disabled:opacity-40 aria-disabled:hover:border-border"
            aria-label={label}
            aria-disabled={disabled}
            onClick={disabled ? undefined : onClick}
        >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={path} />
            </svg>
        </button>
    );
}

function ReviewsCarousel() {
    const { t } = useTranslation();
    const scrollerRef = useRef(null);
    const [scrollState, setScrollState] = useState({ overflow: false, start: true, end: false });

    useEffect(() => {
        const element = scrollerRef.current;
        if (!element) return;

        const update = () => {
            const max = element.scrollWidth - element.clientWidth;
            // snap-start rests the first card at the container's left padding, not at 0.
            const padding = parseFloat(getComputedStyle(element).paddingLeft) || 0;
            setScrollState({
                overflow: max > 1,
                start: element.scrollLeft <= padding + 1,
                end: element.scrollLeft >= max - padding - 1,
            });
        };

        update();
        element.addEventListener("scroll", update, { passive: true });
        const observer = new ResizeObserver(update);
        observer.observe(element);

        return () => {
            element.removeEventListener("scroll", update);
            observer.disconnect();
        };
    }, []);

    const move = (direction) => {
        const element = scrollerRef.current;
        const [first, second] = element.children;
        const step = second ? second.offsetLeft - first.offsetLeft : element.clientWidth;
        element.scrollBy({ left: direction * step });
    };

    return (
        <>
            <div className="flex items-center justify-between gap-4">
                <h2 className="text-3xl font-bold font-display text-heading sm:text-4xl">
                    {t("reviews.section")}
                </h2>
                {/* Visible with a mouse or trackpad. Otherwise out of sight but still
                    reachable by keyboard and screen readers, and shown on focus. */}
                {scrollState.overflow && (
                    <div className="sr-only flex gap-2 focus-within:not-sr-only [@media(any-pointer:fine)]:not-sr-only">
                        <ArrowButton label={t("reviews.previous")} disabled={scrollState.start} onClick={() => move(-1)} path="M15 18l-6-6 6-6" />
                        <ArrowButton label={t("reviews.next")} disabled={scrollState.end} onClick={() => move(1)} path="M9 18l6-6-6-6" />
                    </div>
                )}
            </div>
            <div
                ref={scrollerRef}
                className="flex flex-row items-start gap-5 px-2 py-5 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scrollbar-none [&::-webkit-scrollbar]:hidden mt-3 motion-safe:scroll-smooth"
            >
                {visibleReviews
                .toReversed()
                .map((reviews) => (
                    <CardReviews
                        key={reviews.id}
                        {...reviews}
                    />
                ))}
            </div>
        </>
    );
}

export default ReviewsCarousel;
