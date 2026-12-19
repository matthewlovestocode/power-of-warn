export default function Cartoon({ cartoon }) {
  return (
    <svg
      className="cartoon"
      viewBox={cartoon.viewBox}
      role="img"
      aria-label={cartoon.alt}
      dangerouslySetInnerHTML={{ __html: cartoon.svg() }}
    />
  );
}
