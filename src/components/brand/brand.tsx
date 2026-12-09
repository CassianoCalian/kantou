import Link from "next/link";
import Image from "next/image";

export function Brand() {
  return (
    <Link href="/" className="kantou-brand" aria-label="Kantou">
      <Image
        src="/kantou-transparent.webp"
        alt="KANTOU"
        width={240}
        height={240}
        className="luxury-logo"
        unoptimized
      />
    </Link>
  );
}