import React,{useState} from "react";


export default function Hero() {
  return (
    <section className="hero row align-items-center" id="shop">

      <div className="hero-content col-12 col-lg-5">
        <div className="eyebrow">
          <span></span>
          THE ARTISAN MARKETPLACE
        </div>

        <h1>
          Good things.
          <span>Made by hand.</span>
        </h1>

        <p className="hero-description">
          Discover ceramics, textiles, and more from
          independent makers, and get to know the
          people behind the pieces.
        </p>

        <div className="hero-actions d-flex flex-wrap gap-3">
          <a href="/shop" className="primary-button">
            Explore the shop <span>→</span>
          </a>

          
        </div>
      </div>

      <div className="hero-image-wrapper col-12 col-lg-7">
        <img
          className="hero-image"
          src="https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=1400"
          alt="Handcrafted pottery and ceramics"
        />

        <div className="image-caption">
          <span></span>
          THE HANDMADE EDIT
        </div>
      </div>

    </section>
  );
}
