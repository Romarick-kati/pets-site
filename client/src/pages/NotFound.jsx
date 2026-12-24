import { Link } from 'react-router-dom';
export default function NotFound() {
  return (
    <section className="empty-state full"><span className="empty-icon"><i className="fa-solid fa-paw" /></span><h2>Page not found</h2><p>The page you are looking for has moved or does not exist.</p><Link className="btn btn-primary" to="/">Back to home</Link></section>
  );
}
