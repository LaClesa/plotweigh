import Link from 'next/link';

interface ScreenLink {
  href: string;
  title: string;
  description: string;
}

const screens: ScreenLink[] = [
  {
    href: '/weigh',
    title: 'Weigh-In',
    description: 'Fast farmer lookup, plot confirmation, and weight entry for a sub-20-second ticket.',
  },
  {
    href: '/weigh',
    title: 'Plot Check',
    description: "Map view of the farmer's registered plot, shown automatically before a ticket is confirmed.",
  },
  {
    href: '/tickets',
    title: 'Daily Log',
    description: 'Filter tickets by day or buyer and export a traceable CSV for due-diligence requests.',
  },
  {
    href: '/registry',
    title: 'Farmer & Plot Registry',
    description: 'Add farmers, edit details, and draw or update plot polygons on file.',
  },
];

export default function HomePage() {
  return (
    <main style={{ padding: '2rem', maxWidth: 960, margin: '0 auto' }}>
      <h1
        style={{
          fontFamily: '"IBM Plex Mono", monospace',
          fontSize: '1.5rem',
          color: '#1C1B19',
          marginBottom: '0.5rem',
        }}
      >
        plotweigh
      </h1>
      <p style={{ fontFamily: '"IBM Plex Sans", sans-serif', color: '#6B6456', marginBottom: '2rem', maxWidth: 640 }}>
        Every weighbridge ticket stamped with a farmer ID and a plot polygon already on file, so a batch can be
        traced back to the ground it came from.
      </p>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1rem',
        }}
      >
        {screens.map((screen) => (
          <Link
            key={screen.title}
            href={screen.href}
            style={{
              display: 'block',
              padding: '1.25rem',
              background: '#FFFFFF',
              border: '1px solid #C9C2B4',
              borderRadius: '2px',
              color: '#1C1B19',
              textDecoration: 'none',
              fontFamily: '"IBM Plex Sans", sans-serif',
            }}
          >
            <h2 style={{ fontSize: '1rem', margin: '0 0 0.5rem', color: '#8A3B12' }}>{screen.title}</h2>
            <p style={{ fontSize: '0.875rem', color: '#6B6456', margin: 0 }}>{screen.description}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
