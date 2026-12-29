import { useEffect, useState } from 'react';
import { Shield, Sparkles, Swords } from 'lucide-react';

/** Official item icon, or a category symbol while it is missing. */
export function ItemAvatar({
  name,
  category,
  imageUrl,
  sizeClass = 'w-9 h-9',
}: {
  name: string;
  category: 'weapon' | 'vitality' | 'spirit';
  imageUrl?: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const toneClass =
    category === 'weapon'
      ? 'border-dl-weapon/60 bg-dl-weapon/15 text-dl-weapon'
      : category === 'spirit'
        ? 'border-dl-spirit/60 bg-dl-spirit/15 text-dl-spirit'
        : 'border-dl-vitality/60 bg-dl-vitality/15 text-dl-vitality';

  if (imageUrl && !failed) {
    return (
      <img
        src={imageUrl}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-md object-cover shrink-0 border ${toneClass}`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} rounded-md border flex items-center justify-center shrink-0 ${toneClass}`}
    >
      {category === 'weapon' ? (
        <Swords className="w-4 h-4" />
      ) : category === 'spirit' ? (
        <Sparkles className="w-4 h-4" />
      ) : (
        <Shield className="w-4 h-4" />
      )}
    </span>
  );
}
