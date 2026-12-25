const PAGE = "https://www.producthunt.com/products/blunderwood?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-blunderwood";
const BADGE = "https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1382538&theme=light";

/** Product Hunt's own badge. The picture comes from their site, so the vote count stays current.
    Lazy, or opening the app would fetch it too when the front page is preloaded. */
export function ProductHunt({ className }: { className?: string }) {
  return (
    <a href={PAGE} target="_blank" rel="noopener noreferrer" className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={BADGE} alt="Find Blunderwood on Product Hunt" width={250} height={54} loading="lazy" />
    </a>
  );
}
