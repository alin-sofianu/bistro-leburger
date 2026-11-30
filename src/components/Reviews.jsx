import './Reviews.css'

const highlights = [
  {
    name: 'Andrei Nicolae Ceaușu',
    initials: 'AC',
    rating: 5,
    lang: 'en',
    quote: 'Great! Tasty food, decent prices, private location, loved it!',
  },
  {
    name: 'Husk',
    initials: 'H',
    rating: 5,
    lang: 'en',
    quote: 'The food was well prepared and I really enjoyed the meal.',
  },
  {
    name: 'Cristina Beligan',
    initials: 'CB',
    rating: 5,
    lang: 'ro',
    quote: 'Totul la superlativ de la bucatarie pana la servire!',
    sourceUrl: 'https://restaurantguru.com/Bistro-Le-Club-Ramnicu-Valcea/reviews?bylang=1',
  },
  {
    name: 'Cosmina Matei',
    initials: 'CM',
    rating: 5,
    lang: 'ro',
    quote: 'O atmosfera atat de primitoare, mancare buna, staff foarte zambitor',
    sourceUrl: 'https://restaurantguru.com/Bistro-Le-Club-Ramnicu-Valcea/reviews?bylang=1',
  },
  {
    name: 'Sacuianu Liviu',
    initials: 'SL',
    rating: 5,
    lang: 'ro',
    quote: 'Recomand American burger XXL și pastele Rigatoni cu pesto, crema de brânză și bacon. Porții mari, gustoase și servire rapidă.',
    sourceUrl: 'https://bookingham.ro/ramnicu-valcea/restaurante/bistro-le-burger/1859',
  },
]

function ReviewStars({ rating }) {
  return <span className="google-review-stars" role="img" aria-label={`${String(rating).replace('.', ',')} din 5 stele`} style={{ '--star-fill': `${rating / 5 * 100}%` }}>★★★★★</span>
}

export default function Reviews({ reviewLink }) {
  return (
    <section className="google-reviews section-pad" aria-labelledby="google-reviews-title">
      <div className="container">
        <div className="google-reviews-heading" data-reveal>
          <div>
            <span className="eyebrow">VORBE DE LA MASĂ · RECENZII GOOGLE</span>
            <h2 id="google-reviews-title">Părerile voastre.<br/><em>Pe Google.</em></h2>
          </div>
          <p>O masă, o poveste, o impresie.<br/>Descoperă bistroul prin ochii celor care ne-au trecut pragul.</p>
        </div>

        <div className="google-reviews-grid">
          <aside className="google-rating-card" aria-label="Evaluarea Bistro Le Burger pe Google" data-reveal>
            <img className="google-wordmark" src="/images/google-wordmark.svg" alt="Google" width="116" height="38" loading="lazy"/>
            <span className="google-rating-caption">RECENZIILE OASPEȚILOR</span>
            <p className="google-rating-number">4.4<span>/ 5</span></p>
            <ReviewStars rating={4.4}/>
            <p className="google-rating-count"><strong>745</strong> de recenzii pe Google</p>
            <div className="google-rating-business"><strong>Bistro Le Burger</strong><span>Râmnicu Vâlcea</span></div>
            <a href={reviewLink} target="_blank" rel="noopener noreferrer" className="button google-reviews-button">Vezi recenziile pe Google</a>
          </aside>

          {highlights.map(review => (
            <figure className="google-review-card" key={review.name} data-reveal>
              <figcaption>
                <span className="google-review-avatar" aria-hidden="true">{review.initials}</span>
                <span className="google-review-author"><strong>{review.name}</strong><span>Recenzie Google</span></span>
                <img src="/images/google-g.png" alt="" aria-hidden="true" width="24" height="24" loading="lazy"/>
              </figcaption>
              <ReviewStars rating={review.rating}/>
              <blockquote lang={review.lang} cite={review.sourceUrl}>{review.quote}</blockquote>
              <span className="google-review-excerpt">Din recenziile publicate pe Google</span>
            </figure>
          ))}
        </div>

        <div className="google-reviews-footer" data-reveal>
          <p>Fragmente din recenzii. Experiențele complete sunt pe Google.</p>
          <a href={reviewLink} target="_blank" rel="noopener noreferrer" className="underlined-link">Ai fost la noi? Povestește pe Google.</a>
        </div>
      </div>
    </section>
  )
}
