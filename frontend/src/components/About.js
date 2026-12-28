import React from "react";
import { useNavigate } from "react-router-dom";
import "./css/About.css";

const pillars = [
  {
    title: "For makers",
    text: "Showcase your craft, list products and offer services to customers beyond your neighbourhood.",
  },
  {
    title: "For customers",
    text: "Discover local talent, buy unique handmade creations and book services you can trust.",
  },
  {
    title: "For communities",
    text: "Every purchase supports an independent livelihood and keeps traditional skills alive.",
  },
];

export default function About() {
  const navigate = useNavigate();

  return (
    <main className="ab-page" id="about">
      <header className="ab-hero">
        <p className="ab-eyebrow">The artisan marketplace</p>
        <h1>
          About <em>Us</em>
        </h1>
        <p className="ab-lead">
          At HunarHub, we believe every skill has a story, and every skilled
          individual deserves an opportunity to be recognized.
        </p>
      </header>

      <section className="ab-content">
        <article className="ab-story">
          <h2>Our story</h2>
          <p>
            Across communities, talented cobblers, potters, tailors, artisans,
            and small vendors create remarkable products and provide valuable
            services. Yet, many of them remain unseen, relying on word-of-mouth
            and local customers to sustain their livelihoods.
          </p>
          <strong>We created HunarHub to change that.</strong>
        </article>

        <article className="ab-mission">
          <h2>Our mission</h2>
          <p>
            HunarHub is a digital marketplace that bridges the gap between
            local entrepreneurs and customers. We empower independent makers
            and skilled professionals to showcase their craftsmanship, promote
            handmade products, offer services, and connect with customers
            beyond their immediate communities.
          </p>
          <p>
            Our platform makes it easier for customers to discover local
            talent, support independent businesses, purchase unique handmade
            creations, and access trusted services.
          </p>
        </article>
      </section>

      <section className="ab-pillars" aria-label="Who HunarHub is for">
        {pillars.map((pillar, index) => (
          <article className="ab-pillar" key={pillar.title}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <h3>{pillar.title}</h3>
            <p>{pillar.text}</p>
          </article>
        ))}
      </section>

      <section className="ab-cta">
        <h2>Ready to discover local talent?</h2>
        <div>
          <button className="ab-button primary" onClick={() => navigate("/shop")}>
            Browse products
          </button>
          <button className="ab-button" onClick={() => navigate("/services")}>
            Find services
          </button>
        </div>
      </section>
    </main>
  );
}