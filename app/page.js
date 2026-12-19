import Link from 'next/link';
import Cartoon from '../components/Cartoon';
import { cartoons } from '../lib/cartoons';

export default function Home() {
  return (
    <>
      <p className="intro">
        One executive gets the awards. Thousands of nurses do the work. These cartoons are about the difference.
      </p>
      <div className={cartoons.length > 1 ? 'grid' : 'single'}>
        {[...cartoons].reverse().map(c => (
          <article key={c.slug} className="card">
            <h2 className="f-hand">
              <span className="num f-slab">No. {c.number}</span>
              <Link href={`/cartoons/${c.slug}/`}>“{c.title}”</Link>
            </h2>
            <Cartoon cartoon={c} />
          </article>
        ))}
      </div>
      <Link href="/margin-farm/" className="promo">
        <span className="num f-slab">Play</span>
        <span className="f-hand">Margin Farm: you are the CEO, and the hospital is your farm →</span>
      </Link>
    </>
  );
}
