// JSON-LD of a project page. Used both by the prerender script and by React, so
// the initial HTML and the hydrated DOM carry the same data.
export function buildProjectStructuredData({
    locale,
    siteUrl,
    homeUrl,
    homeLabel,
    projectUrl,
    pageTitle,
    title,
    description,
    imageUrl,
    liveUrl,
}) {
    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebPage",
                "@id": `${projectUrl}#webpage`,
                url: projectUrl,
                name: pageTitle,
                description,
                inLanguage: locale,
                isPartOf: { "@id": `${siteUrl}#website` },
            },
            {
                "@type": "CreativeWork",
                "@id": `${projectUrl}#project`,
                url: projectUrl,
                name: title,
                description,
                image: imageUrl,
                inLanguage: locale,
                mainEntityOfPage: { "@id": `${projectUrl}#webpage` },
                creator: {
                    "@type": "Person",
                    "@id": `${siteUrl}#person`,
                    name: "Mirko Freschi",
                },
                ...(liveUrl ? { sameAs: liveUrl } : {}),
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: homeLabel, item: homeUrl },
                    { "@type": "ListItem", position: 2, name: title, item: projectUrl },
                ],
            },
        ],
    };
}
