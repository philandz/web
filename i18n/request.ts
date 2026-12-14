import { getRequestConfig } from "next-intl/server";

import { isAppLocale, routing } from "@/i18n/routing";

async function loadMessages(locale: string) {
  const [common, auth, dashboard, admin, budget, sharing, notification, planner, tools, focus, notes] = await Promise.all([
    import(`@/locales/${locale}/common.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/auth.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/dashboard.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/admin.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/budget.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/sharing.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/notification.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/planner.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/tools.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/focus.json`).then((mod) => mod.default),
    import(`@/locales/${locale}/notes.json`).then((mod) => mod.default),
  ]);

  return {
    common,
    auth,
    dashboard,
    admin,
    budget,
    sharing,
    notification,
    planner,
    tools,
    focus,
    notes,
  };
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = requested && isAppLocale(requested) ? requested : routing.defaultLocale;

  return {
    locale,
    messages: await loadMessages(locale)
  };
});
