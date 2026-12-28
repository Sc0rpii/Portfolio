// Which GA4 measurement ID may be used on a given host. The production ID is
// honoured only on the public site; everywhere else (localhost, previews, other
// subdomains) only an explicit test ID. Without an ID, GA4 stays off.
const PRODUCTION_HOSTS = ["mirkofreschi.com", "www.mirkofreschi.com"];

export function resolveMeasurementId(hostname, { productionId, testId } = {}) {
    const id = PRODUCTION_HOSTS.includes(hostname) ? productionId : testId;
    return id?.trim() || null;
}
