import type { Metadata } from "next";
import { PageHead } from "@/components/layout/PageHead";
import { brand } from "@/data/home";
import { pageMetadata } from "@/lib/seo-metadata";
import styles from "../inner.module.css";

const heading = "Win a New Year 2027 Gift Hamper 🎁";
const description =
  "Start the New Year with a gift from us! One lucky follower will win a gift hamper worth over Rs. 1,500 from the Gift Heritage Nepal team. Entries close on January 1, 2027.";

export const metadata: Metadata = pageMetadata({
  path: "/giveaway",
  title: `Giveaway — ${brand.name}`,
  description,
  seo: { noIndex: true },
});

const termSections = [
  {
    title: "Eligibility",
    items: [
      { n: 1, text: "The giveaway is open to residents of Nepal." },
      {
        n: 2,
        text: "Only one entry is allowed per person. Fake or duplicate accounts will be disqualified.",
      },
    ],
  },
  {
    title: "How to enter",
    items: [
      {
        n: 3,
        text: "Participants must follow both the Gift Heritage Nepal Facebook and Instagram pages.",
      },
      { n: 4, text: "Participants must tag at least 3 friends in the comments." },
      {
        n: 5,
        text: "Entries close on January 1, 2027, at 11:59 PM (Nepal time).",
      },
    ],
  },
  {
    title: "Winner selection",
    items: [
      {
        n: 6,
        text: "One winner will be chosen at random and announced on January 2, 2027.",
      },
      {
        n: 7,
        text: "The winner must reply within 3 days of the announcement, or another winner may be drawn.",
      },
      {
        n: 8,
        text: "The winner must be able to verify their identity. A winner who is unable to do so will be disqualified, and another winner may be drawn.",
      },
    ],
  },
  {
    title: "Prize and delivery",
    items: [
      {
        n: 9,
        text: "The hamper is worth over Rs. 1,500 and cannot be exchanged for cash. Its contents are decided by Gift Heritage Nepal.",
      },
      {
        n: 10,
        text: "Delivery is free within Kathmandu Valley. Winners elsewhere must pay the delivery charge.",
      },
    ],
  },
  {
    title: "Privacy",
    items: [
      {
        n: 11,
        text: "Personal details shared by participants will be used only to run this giveaway and deliver the prize.",
      },
    ],
  },
];

export default function GiveawayPage() {
  return (
    <div className={styles.page}>
      <PageHead label="( Giveaway )" title={heading} lead={description} />

      <div className={styles.articleBody}>
        <div className={styles.prose}>
          <p>Giveaway Terms &amp; Conditions</p>

          {termSections.map((section) => (
            <section key={section.title} className={styles.legalSection}>
              <h2>{section.title}</h2>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: "1.4em",
                  display: "grid",
                  gap: "10px",
                  color: "var(--muted)",
                }}
              >
                {section.items.map((item) => (
                  <li key={item.n} value={item.n}>
                    {item.text}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
