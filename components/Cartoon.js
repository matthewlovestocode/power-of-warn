export default function Cartoon({ cartoon }) {
  return (
    <svg
      className="cartoon"
      viewBox="0 0 1080 1080"
      role="img"
      aria-label={cartoon.alt}
      dangerouslySetInnerHTML={{ __html: cartoon.svg() }}
    />
  );
}
