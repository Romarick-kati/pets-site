import { Link } from 'react-router-dom';
export default function PageHero({ title, sub, crumb, image }) {
  return (
    <section className="page-hero" style={image ? { '--hero-img': `url(${image})` } : undefined}>
      <div className="container">
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><i className="fa-solid fa-chevron-right" /><span>{crumb || title}</span></nav>
        <h1 className="rise">{title}</h1>
        {sub && <p className="lead rise" style={{ '--d': '100ms' }}>{sub}</p>}
      </div>
    </section>
  );
}
