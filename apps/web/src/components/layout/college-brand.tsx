import Image from 'next/image';
import Link from 'next/link';
import type { ApprovedImage } from '@/repositories/media';

export function CollegeBrand({ logo }: { logo?: ApprovedImage }) {
  return (
    <Link className={`brand${logo ? ' brand-with-logo' : ''}`} href="/">
      {logo && (
        <Image
          src={logo.src}
          alt=""
          width={logo.width}
          height={logo.height}
          sizes="48px"
          className="brand-logo"
        />
      )}
      <span className="brand-wordmark">
        <span className="brand-top">The Scott </span>
        <span className="brand-bottom">Science College</span>
      </span>
      <span className="sr-only">, home</span>
    </Link>
  );
}
