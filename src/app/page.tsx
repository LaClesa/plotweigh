import Link from 'next/link';
import { Scale, MapPinned, Receipt, Users, ArrowRight, type LucideIcon } from 'lucide-react';

interface ScreenLink {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

const screens: ScreenLink[] = [
  {
    href: '/weigh',
    title: 'Weigh-In',
    description: 'Fast farmer lookup, plot confirmation, and weight entry for a sub-20-second ticket.',
    icon: Scale,
  },
  {
    href: '/weigh',
    title: 'Plot Check',
    description: "Map view of the farmer's registered plot, shown automatically before a ticket is confirmed.",
    icon: MapPinned,
  },
  {
    href: '/tickets',
    title: 'Daily Log',
    description: 'Filter tickets by day or buyer and export a traceable CSV for due-diligence requests.',
    icon: Receipt,
  },
  {
    href: '/registry',
    title: 'Farmer & Plot Registry',
    description: 'Add farmers, edit details, and draw or update plot polygons on file.',
    icon: Users,
  },
];

export default function HomePage() {
  return (
    <div className="stack stack-loose">
      <div className="stack stack-tight">
        <p className="kicker">Weighbridge capture</p>
        <h1 className="page-title">Stamp every ticket with a farmer ID and a plot on file.</h1>
        <p className="page-lede">
          Rubber and other smallholder cooperatives weigh deliveries from thousands of farmers into one mixed
          batch. PlotWeigh ties each weighing back to the plot it came from, so a batch can answer a buyer&rsquo;s
          due-diligence question instead of losing the whole consignment.
        </p>
        <div>
          <Link href="/weigh" className="button-primary">
            <Scale aria-hidden="true" size={18} />
            Start weighing
          </Link>
        </div>
      </div>
      <div className="grid-cards">
        {screens.map((screen) => (
          <Link key={screen.title} href={screen.href} className="panel card-link">
            <screen.icon className="card-link-icon" aria-hidden="true" />
            <h2 className="card-link-title">{screen.title}</h2>
            <p className="card-link-desc">{screen.description}</p>
            <span className="card-link-cta">
              Open
              <ArrowRight className="icon" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
