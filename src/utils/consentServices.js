import { googleAnalyticsService } from "./analytics";

// Every non-essential tracking service must be listed here and nowhere else:
// it is only started through enable(), which runs after the visitor accepts.
// Each entry is { id, enable(), disable() }; disable() must stop collection and
// remove the service's cookies. Replacing GA4 with GTM later means swapping this entry.
const services = [googleAnalyticsService];

export function applyConsent(status) {
    services.forEach((service) => {
        if (status === "accepted") {
            service.enable();
        } else {
            service.disable();
        }
    });
}
