import { useEffect, useState } from 'react';

/** Keep SVG landmarks usable when a local asset cannot load. */
export default function useImageFailed(source) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const image = new Image();
    const fail = () => setFailed(true);
    image.addEventListener('error', fail);
    image.src = source;
    return () => image.removeEventListener('error', fail);
  }, [source]);
  return failed;
}
