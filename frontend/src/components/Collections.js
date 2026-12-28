import { Link } from "react-router-dom";

export default function Collections() {
  const categories = [
    {
      name: "Ceramics",
      subtitle: "Wheel-thrown & glazed",
      image:
        "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=500",
    },
    {
      name: "Textiles",
      subtitle: "Woven & stitched",
      image:
        "https://images.unsplash.com/photo-1600166898405-da9535204843?w=500",
    },
    {
      name: "Home goods",
      subtitle: "Objects for everyday rituals",
      image:
        "https://images.unsplash.com/photo-1610701596007-11502861dcfa?w=500",
    },
  ];

  return (
    <section className="collections" id="collections">
      <div className="collection-heading">
        <span className="eyebrow">THE COLLECTIONS</span>
        <h2>Shop by craft</h2>
      </div>

      <div className="category-list row g-3">
        {categories.map((category) => (
          <div className="col-12 col-md-6 col-lg-4" key={category.name}>
            <Link
              to={`/shop?category=${encodeURIComponent(category.name)}`}
              className="category-card"
            >
              <img src={category.image} alt={category.name} />

              <div className="category-info">
                <h3>{category.name}</h3>
                <p>{category.subtitle}</p>
              </div>

              <span className="category-arrow">↗</span>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}