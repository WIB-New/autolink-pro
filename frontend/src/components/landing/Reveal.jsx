import React, { useEffect, useRef, useState } from 'react';

/* Enveloppe « apparition au défilement » : l'enfant glisse vers le haut
   (ou zoome, avec variant="scale") quand il entre dans le viewport.
   delay (ms) permet de décaler les éléments d'une même grille. */
export default function Reveal({ children, delay = 0, variant = 'up', className = '', as: Tag = 'div' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); io.disconnect(); } },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={`reveal ${variant === 'scale' ? 'reveal-scale' : ''} ${visible ? 'reveal-visible' : ''} ${className}`}
      style={{ '--reveal-delay': `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
