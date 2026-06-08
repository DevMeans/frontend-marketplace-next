'use client';

import { useState } from 'react';
import Image, { type ImageProps } from 'next/image';

type MarketplaceImageProps = ImageProps & {
  skeletonClassName?: string;
};

export function MarketplaceImage({ className = '', skeletonClassName = '', onLoad, ...props }: MarketplaceImageProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      <span
        className={`mk-image-skeleton ${loaded ? 'is-hidden' : ''} ${skeletonClassName}`}
        aria-hidden="true"
      />
      <Image
        {...props}
        className={`mk-image ${loaded ? 'is-loaded' : ''} ${className}`}
        onLoad={(event) => {
          setLoaded(true);
          onLoad?.(event);
        }}
      />
    </>
  );
}
