
import React from "react";
import { Link, useParams } from "react-router-dom";
import "./css/Journal.css";

export const articles = [
  {
    slug: "beauty-of-handmade",
    category: "HANDMADE LIVING",
    readTime: "3 MIN READ",
    title: "The Beauty of Handmade",
    description: "Why imperfections make handmade products special.",
    image:
      "https://images.unsplash.com/photo-1493106641515-6b5631de4bb9?w=1200",
    intro:
      "There is something special about an object made by hand. Every curve, texture and tiny imperfection carries a story that no machine can recreate.",
    paragraphs: [
      "Run a finger around the rim of a handmade cup and you may feel it rise and dip. Turn it over and you might find a faint line where the potter trimmed the foot. These small details tell you how the piece was made in a way a perfectly smooth surface never could.",
      "Variations show up in the glaze, too. It might pool darker at the bottom of a bowl or turn thin and pale along its rim. Set two bowls from the same batch side by side and you will see where they differ.",
      "Handmade objects remind us that beauty does not always come from perfection. It comes from the care, patience and individuality behind every creation.",
    ],
    quote: "A handmade cup can belong to a set and still be one of a kind.",
    quoteLabel: "A DETAIL WORTH KEEPING",
  },
  {
    slug: "skill-worth-preserving",
    category: "PEOPLE",
    readTime: "6 MIN READ",
    title: "A Skill Worth Preserving",
    description: "Celebrating traditional skills and the people who keep them alive.",
image:
  "https://images.unsplash.com/photo-1452860606245-08befc0ff44b?w=1200",
    intro:
      "Behind every traditional craft is a person who has spent years learning, practising and perfecting a skill.",
    paragraphs: [
      "Across towns and villages, craftspeople continue traditions passed down through generations. Their work is more than a profession. It is knowledge shaped by experience, patience and a deep connection to their community.",
      "But traditional skills can easily go unnoticed. As markets change and younger generations explore different opportunities, many skilled makers struggle to find customers who value their work.",
      "Giving these makers visibility creates an opportunity for their skills to reach new audiences and for their traditions to continue into the future.",
    ],
    quote: "When we support a craftsperson, we help keep a tradition alive.",
    quoteLabel: "THE PEOPLE BEHIND THE CRAFT",
  },
  {
    slug: "life-of-a-potter",
    category: "CRAFT STORIES",
    readTime: "4 MIN READ",
    title: "A Life Shaped in Clay",
    description: "Discover the patience and creativity behind every pottery piece.",
    image:
      "https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=1200",
    intro:
      "A simple lump of clay can become something beautiful in the hands of someone who understands it.",
    paragraphs: [
      "For a potter, the process begins long before a finished bowl or vase appears. Clay must be prepared, shaped and given time to dry before it can be fired.",
      "Each stage requires a different kind of attention. The slightest change in pressure can affect the shape, while the firing process brings its own unpredictable results.",
      "The finished piece carries all those decisions within it. What looks simple on a shelf may represent hours of work and years of practice.",
    ],
    quote: "Every piece of clay holds the possibility of becoming something meaningful.",
    quoteLabel: "FROM THE POTTER'S HANDS",
  },
  {
    slug: "craftsmanship-in-everyday-life",
    category: "HANDMADE LIVING",
    readTime: "5 MIN READ",
    title: "Craftsmanship in Everyday Life",
    description: "How handmade objects bring character to the spaces we live in.",
image:
  "https://images.unsplash.com/photo-1679246649830-66e3a7382257?w=1100",
    intro:
      "The objects we use every day can do more than serve a purpose. They can bring warmth, character and meaning into our homes.",
    paragraphs: [
      "A woven basket, a ceramic plate or a carefully stitched textile can transform an ordinary space. These objects often carry the marks of the hands that made them.",
      "Choosing handmade products also means choosing to appreciate the time and thought behind an object. Instead of buying something simply because it is convenient, we begin to notice how it was created.",
      "Small choices can make a difference. Supporting independent makers helps their work find a place in everyday life.",
    ],
    quote: "The most meaningful objects are often the ones with a story.",
    quoteLabel: "MADE TO BE APPRECIATED",
  },
  {
    slug: "supporting-local-makers",
    category: "COMMUNITY",
    readTime: "4 MIN READ",
    title: "The Value of Supporting Local Makers",
    description: "Why choosing local craftsmanship makes a difference.",
    image:
      "https://images.unsplash.com/photo-1452860606245-08befc0ff44b?w=1200",
    intro:
      "Every purchase can be an opportunity to support someone's skill, livelihood and independent journey.",
    paragraphs: [
      "Local makers are an important part of our communities. They create useful products, preserve regional techniques and bring individuality to the things we own.",
      "Yet many independent entrepreneurs still rely on word of mouth to find customers. Their work deserves to be discovered beyond the streets and neighbourhoods where they operate.",
      "When customers choose local craftsmanship, they help create opportunities for small businesses to grow and for more people to discover the value of handmade work.",
    ],
    quote: "Behind every local business is a person with a skill worth discovering.",
    quoteLabel: "THE HUNARHUB IDEA",
  },
];

export default function Journal() {
  return (
    <div className="journal-page">
      <section className="journal-banner">
        <div>
          <span className="journal-eyebrow">THE ARTISAN MARKETPLACE</span>
          <h1>JOURNAL</h1>
        </div>

        <p>
          At HunarHub, we believe every skill has a story, and every skilled
          individual deserves an opportunity to be recognized.
        </p>
      </section>

      <section className="journal-listing">
        <div className="journal-listing-top">
          <span>FROM THE JOURNAL</span>
          <span>{String(articles.length).padStart(2, "0")} STORIES</span>
        </div>

        <div className="journal-grid">
          {articles.map((article) => (
            <article className="journal-card" key={article.slug}>
              <Link to={`/journal/${article.slug}`} className="journal-card-image">
                <img src={article.image} alt={article.title} />
              </Link>

              <div className="journal-meta">
                <span>{article.category}</span>
                <span>·</span>
                <span>{article.readTime}</span>
              </div>

              <h2>
                <Link to={`/journal/${article.slug}`}>{article.title}</Link>
              </h2>

              <p>{article.description}</p>

              <Link
                to={`/journal/${article.slug}`}
                className="journal-read-link"
              >
                Read story <span>→</span>
              </Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function JournalArticle() {
  const { slug } = useParams();
  const article = articles.find((item) => item.slug === slug);

  if (!article) {
    return (
      <div className="journal-not-found">
        <h1>Story not found</h1>
        <Link to="/journal">← Back to Journal</Link>
      </div>
    );
  }

  return (
    <article className="journal-article-page">
      <Link to="/journal" className="journal-back-link">
        ← Back to Journal
      </Link>

      <section className="article-hero">
        <div className="article-heading">
          <div className="journal-meta">
            <span>{article.category}</span>
            <span>·</span>
            <span>{article.readTime}</span>
          </div>

          <h1>{article.title}</h1>
          <p>{article.description}</p>
        </div>

        <div className="article-hero-image">
          <img src={article.image} alt={article.title} />
        </div>
      </section>

      <section className="article-body">
        <aside className="article-sidebar">
          <span>HUNARHUB JOURNAL</span>
          <p>{article.category}</p>
        </aside>

        <div className="article-copy">
          <h2>{article.intro}</h2>

          {article.paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>

        <aside className="article-quote">
          <span>{article.quoteLabel}</span>
          <blockquote>{article.quote}</blockquote>
        </aside>
      </section>

      <section className="more-stories">
        <div>
          <span className="journal-eyebrow">KEEP EXPLORING</span>
          <h2>More stories worth discovering.</h2>
        </div>

        <Link to="/journal" className="journal-read-link">
          Explore the journal →
        </Link>
      </section>
    </article>
  );
}


export function JournalPreview() {
  const featuredArticles = articles.slice(0, 3);

  return (
    <section className="journal-preview">
      <div className="journal-preview-heading">
        <div>
          <span className="journal-eyebrow">STORIES & CRAFTSMANSHIP</span>
          <h2>From the <em>Journal</em></h2>
          <p>
            Stories of creativity, tradition and the people behind
            the things we love.
          </p>
        </div>

        <Link to="/journal" className="journal-view-all">
          Explore all stories <span>↗</span>
        </Link>
      </div>

      <div className="journal-preview-grid">
        {featuredArticles.map((article) => (
          <article className="journal-preview-card" key={article.slug}>
            <Link
              to={`/journal/${article.slug}`}
              className="journal-preview-image"
            >
              <img src={article.image} alt={article.title} />
            </Link>

            <div className="journal-meta">
              <span>{article.category}</span>
              <span>·</span>
              <span>{article.readTime}</span>
            </div>

            <h3>
              <Link to={`/journal/${article.slug}`}>
                {article.title}
              </Link>
            </h3>

            <p>{article.description}</p>

            <Link
              to={`/journal/${article.slug}`}
              className="journal-read-link"
            >
              Read story <span>→</span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

