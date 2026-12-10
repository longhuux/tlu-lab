import Image from "next/image";
import Link from "next/link";

export function BrandLogo() {
  return (
    <Link
      href="/"
      className="brand-logo"
      aria-label="Đại học Thăng Long, về trang TLU Lab"
    >
      <Image
        src="/brand/thang-long-logo.png"
        alt="Đại học Thăng Long"
        width={157}
        height={45}
        priority
        unoptimized
      />
    </Link>
  );
}
