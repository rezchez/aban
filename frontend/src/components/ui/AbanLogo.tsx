import type { ImgHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function AbanLogo({
  className = "h-10 w-10",
  alt = "آبان",
  width = 48,
  height = 48,
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <img
      src="/next/images/logo-aban.webp"
      alt={alt}
      width={width}
      height={height}
      decoding="async"
      className={cn(
        "shrink-0 rounded-xl bg-white object-contain p-0.5",
        className
      )}
      {...props}
    />
  );
}
