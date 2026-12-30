import "./style/Privacy.css";
import { Fragment, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Navbar from "../components/navigation/Navbar";
import Footer from "../components/section/Footer";
import Seo from "../components/seo/Seo";

// The policy text lives in the language files. It only uses **bold**, `code`,
// web addresses and the privacy email, turned into elements here.
const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|https:\/\/[^\s]+[^\s.,;:)]|privacy@mirkofreschi\.com)/g;

function RichText({ text }) {
    return text.split(INLINE).map((part, index) => {
        if (part.startsWith("**")) {
            return <strong key={index}><RichText text={part.slice(2, -2)} /></strong>;
        }
        if (part.startsWith("`")) {
            return <code key={index}>{part.slice(1, -1)}</code>;
        }
        if (part.startsWith("https://")) {
            return <a key={index} href={part} target="_blank" rel="noreferrer">{part}</a>;
        }
        if (part === "privacy@mirkofreschi.com") {
            return <a key={index} href={`mailto:${part}`}>{part}</a>;
        }
        return <Fragment key={index}>{part}</Fragment>;
    });
}

function Block({ block, labelledBy }) {
    if (block.heading) {
        return <h3>{block.heading}</h3>;
    }

    if (block.list) {
        return (
            <ul>
                {block.list.map((item) => (
                    <li key={item}><RichText text={item} /></li>
                ))}
            </ul>
        );
    }

    if (block.table) {
        return (
            <div className="policy-table" role="region" aria-labelledby={labelledBy} tabIndex={0}>
                <table>
                    <thead>
                        <tr>
                            {block.table.head.map((cell) => (
                                <th key={cell} scope="col">{cell}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {block.table.rows.map((row) => (
                            <tr key={row[0]}>
                                {row.map((cell, index) => (
                                    <td key={index}><RichText text={cell} /></td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    }

    return <p><RichText text={block.text} /></p>;
}

function Privacy(){
    const { t } = useTranslation();
    const { hash } = useLocation();
    const sections = t("privacy.sections", { returnObjects: true });

    // The router does not scroll to anchors on in-app navigation.
    useEffect(() => {
        if (hash) {
            document.getElementById(hash.slice(1))?.scrollIntoView();
        }
    }, [hash]);

    return(
    <>
    <Seo
        title={`${t("privacy.title")} | Mirko Freschi`}
        description={t("privacy.intro1")}
        path="/privacy-policy"
        robots="noindex, follow"
        structuredData={null}
    />
    <Navbar />
    <main id="privacy-body" className="text-body">
        <header>
            <h1>{t("privacy.title")}</h1>
            <p className="policy-updated">{t("privacy.updated")}</p>
            <p>{t("privacy.intro1")}</p>
            <p>{t("privacy.intro2")}</p>
        </header>

        <nav aria-labelledby="policy-contents">
            <h2 id="policy-contents">{t("privacy.contents")}</h2>
            <ul className="policy-contents">
                {sections.map((section) => (
                    <li key={section.id}>
                        <a href={`#${section.id}`}>{section.title}</a>
                    </li>
                ))}
            </ul>
        </nav>

        {sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
                <h2 id={`${section.id}-title`}>{section.title}</h2>
                {section.blocks.map((block, index) => (
                    <Block key={index} block={block} labelledBy={`${section.id}-title`} />
                ))}
            </section>
        ))}
    </main>
    <Footer />
    </>
    );
}

export default Privacy;
