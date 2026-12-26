import Image from "next/image";

interface EnCareLogoProps {
  variant?: "full" | "icon" | "on-dark" | "white";
  height?: number;
  className?: string;
  priority?: boolean;
}

export function EnCareLogo({
  variant = "full",
  height = 34,
  className = "",
  priority = false,
}: EnCareLogoProps) {
  if (variant === "icon") {
    return (
      <Image
        src="/brand/encare-icon.svg"
        alt="EnCare"
        width={height}
        height={height}
        priority={priority}
        className={`shrink-0 ${className}`}
      />
    );
  }

  const src =
    variant === "on-dark"
      ? "/brand/encare-logo-on-dark.svg"
      : variant === "white"
        ? "/brand/encare-logo-white.svg"
        : "/brand/encare-logo.svg";

  // Native SVG viewBox is 382 x 100
  const width = Math.round(height * 3.82);

  return (
    <Image
      src={src}
      alt="EnCare"
      width={width}
      height={height}
      priority={priority}
      className={`shrink-0 ${className}`}
    />
  );
}
