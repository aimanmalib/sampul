// Questions, from the language files (home.faq holds {q, a} under keys 1, 2, 3…); native <details> so it works without script state.
import { useApp } from "../app.js";

export function Faq() {
  const { t } = useApp();
  const items: { q: string; a: string }[] = [];
  for (let i = 1; ; i++) {
    const q = t(`home.faq.${i}.q`);
    if (q === `home.faq.${i}.q`) break;
    items.push({ q, a: t(`home.faq.${i}.a`) });
  }
  return (
    <section className="faq wrap">
      <h2 className="h2">{t("home.faqTitle")}</h2>
      <div className="faq-list">
        {items.map((it) => (
          <details key={it.q}>
            <summary>{it.q}</summary>
            <p>{it.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
