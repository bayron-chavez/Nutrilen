import Image from 'next/image';

interface LogoMarcaProps {
  size?: number;
  className?: string;
}

/**
 * Renderiza el logotipo oficial de la aplicación.
 */
export function LogoMarca({ size = 32, className = '' }: LogoMarcaProps) {
  return (
    <Image
      src="/icons/logo.png"
      alt=""
      width={size}
      height={size}
      priority
      aria-hidden="true"
      className={className ? `nl-logo-img ${className}` : 'nl-logo-img'}
    />
  );
}
