import { useTranslation } from "react-i18next";

function CardDetails({label, title, description}){
    const{t} = useTranslation();
    return(
        <div className="interactive-card flex h-full w-full flex-col gap-5 border border-border bg-surface p-5 text-left rounded-card sm:gap-6 sm:p-7.5">
            <span
            className="px-3 py-1 text-sm font-semibold w-fit text-primary font-body bg-shadow rounded-button"
            >
                {t(label)}
            </span>
            <h3
            className="text-xl font-bold text-heading font-display sm:text-2xl"
            >
                {t(title)}
            </h3>
            <p
            className="text-sm leading-6 text-body font-body sm:text-base"
            >
                {t(description)}
            </p>
        </div>
    );
}

export default CardDetails;
