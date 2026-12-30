// JSON-LD of the Home and Services pages. Used both by the prerender script and
// by React, so the initial HTML and the hydrated DOM carry the same data.
export function buildHomeStructuredData({
    locale,
    siteUrl,
    homeUrl,
    name,
    role,
    localizedRole,
    description,
    socialProfiles,
}) {
    const personId = `${siteUrl}#person`;
    const websiteId = `${siteUrl}#website`;

    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Person",
                "@id": personId,
                name,
                url: siteUrl,
                jobTitle: role,
                description,
                sameAs: socialProfiles,
                address: {
                    "@type": "PostalAddress",
                    addressLocality: "Palermo",
                    addressRegion: "Sicilia",
                    addressCountry: "IT",
                },
                knowsAbout: [
                    "Web Development",
                    "iOS Development",
                    "React",
                    "Tailwind CSS",
                    "Swift",
                    "SwiftUI",
                    "UI/UX Design",
                ],
            },
            {
                "@type": "WebSite",
                "@id": websiteId,
                url: homeUrl,
                name,
                description,
                inLanguage: locale,
                author: { "@id": personId },
            },
            {
                "@type": "ProfilePage",
                "@id": `${homeUrl}#profile`,
                url: homeUrl,
                name: `${name} — ${localizedRole}`,
                description,
                inLanguage: locale,
                mainEntity: { "@id": personId },
                isPartOf: { "@id": websiteId },
            },
        ],
    };
}

export function buildServicesStructuredData({
    locale,
    siteUrl,
    homeUrl,
    homeLabel,
    servicesUrl,
    pageTitle,
    description,
    sectionLabel,
    providerName,
    services,
}) {
    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebPage",
                "@id": `${servicesUrl}#webpage`,
                url: servicesUrl,
                name: pageTitle,
                description,
                inLanguage: locale,
                isPartOf: { "@id": `${siteUrl}#website` },
                about: { "@id": `${siteUrl}#person` },
            },
            {
                "@type": "ItemList",
                "@id": `${servicesUrl}#services`,
                name: pageTitle,
                itemListElement: services.map((service, index) => ({
                    "@type": "ListItem",
                    position: index + 1,
                    item: {
                        "@type": "Service",
                        name: service.name,
                        description: service.description,
                        url: `${servicesUrl}#services`,
                        areaServed: [
                            { "@type": "City", name: "Palermo" },
                            { "@type": "Country", name: "Italy" },
                            "Worldwide",
                        ],
                        provider: {
                            "@type": "Person",
                            "@id": `${siteUrl}#person`,
                            name: providerName,
                        },
                    },
                })),
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: homeLabel, item: homeUrl },
                    { "@type": "ListItem", position: 2, name: sectionLabel, item: servicesUrl },
                ],
            },
        ],
    };
}
