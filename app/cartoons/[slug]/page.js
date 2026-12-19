import Link from 'next/link';
import { notFound } from 'next/navigation';
import Cartoon from '../../../components/Cartoon';
import { cartoons, getCartoon } from '../../../lib/cartoons';

export const dynamicParams = false;
export const generateStaticParams = () => cartoons.map(c => ({ slug: c.slug }));

export async function generateMetadata({ params }) {
  const c = getCartoon((await params).slug);
  return c ? { title: `No. ${c.number}: ${c.title}`, description: c.alt } : {};
}

export default async function CartoonPage({ params }) {
  const c = getCartoon((await params).slug);
  if (!c) notFound();
  return (
    <article className="single card">
      <h1 className="f-hand">
        <span className="num f-slab">No. {c.number}</span>“{c.title}”
      </h1>
      <Cartoon cartoon={c} />
      <p className="describe">{c.alt}</p>
      <p className="f-hand back"><Link href="/">← all cartoons</Link></p>
    </article>
  );
}
