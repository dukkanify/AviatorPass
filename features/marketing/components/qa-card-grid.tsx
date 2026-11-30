import { QA_ITEMS, QA_TOPIC_LABELS, type QaItem } from "@/features/marketing/content/qa";

function QaCardGrid({ items = QA_ITEMS }: { items?: readonly QaItem[] }) {
  return (
    <div className="atpl-qa-grid">
      {items.map((item) => (
        <article key={item.q} className="atpl-qa-card">
          <p className="atpl-qa-card-topic">{QA_TOPIC_LABELS[item.topic]}</p>
          <h3 className="atpl-qa-card-q">{item.q}</h3>
          <p className="atpl-qa-card-a">{item.a}</p>
        </article>
      ))}
    </div>
  );
}

export { QaCardGrid };
