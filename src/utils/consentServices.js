import { googleAnalyticsService } from "./analytics";

// Every non-essential tracking service must be listed here and nowhere else:
// it is only started through enable(), which runs after the visitor accepts.
// Each entry is { id, enable(), disable(), needsReload() }; disable() must stop
// collection and remove the service's cookies, needsReload() is true when only a
// new page can enable the service again. GA4 runs inside the GTM container, so this
// entry controls the container as a whole.
const services = [googleAnalyticsService];

export function applyConsent(status, options) {
    services.forEach((service) => {
        if (status === "accepted") {
            service.enable();
        } else {
            service.disable(options);
        }
    });
}

export function needsReloadToEnable() {
    return services.some((service) => service.needsReload());
}
