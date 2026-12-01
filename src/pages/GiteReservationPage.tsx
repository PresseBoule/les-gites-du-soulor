import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Home } from 'lucide-react';
import { Toaster } from 'sonner';
import { GiteBookingCalendar } from '../components/booking/GiteBookingCalendar';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { GITE_ROUTES, giteReservationPath } from '../lib/booking/giteRoutes.mjs';

export function GiteReservationPage() {
  const { slug } = useParams<{ slug?: string }>();
  const selected = GITE_ROUTES.find(gite => gite.slug === slug) ?? GITE_ROUTES[0];

  useEffect(() => { window.scrollTo(0, 0); }, [slug]);

  if (slug && !GITE_ROUTES.some(gite => gite.slug === slug)) return <Navigate to="/reservation/gites" replace />;

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#3a4a5a] via-[#2d3843] to-[#3a4a5a] pt-32 pb-24 text-white">
      <Helmet>
        <title>Réserver un gîte | Les Gîtes du Soulor</title>
        <meta name="robots" content="noindex,follow" />
      </Helmet>
      <div className="container mx-auto px-4 max-w-6xl">
        <Link to={slug ? `/gites/${slug}` : '/gites'} className="inline-flex items-center gap-2 text-[#c4a574] hover:text-white transition-colors mb-8">
          <ArrowLeft size={18} /> Retour aux gîtes
        </Link>
        <header className="text-center mb-10">
          <CalendarDays className="mx-auto mb-4 text-[#c4a574]" size={40} />
          <h1 className="text-4xl md:text-5xl text-white mb-4" style={{ fontFamily: 'serif' }}>Réserver un gîte</h1>
          <p className="text-white/70">Choisissez votre gîte et consultez ses disponibilités.</p>
        </header>
        <nav aria-label="Choisir un gîte" className="flex justify-center gap-3 mb-8 flex-wrap">
          {GITE_ROUTES.map(gite => (
            <Link key={gite.id} to={giteReservationPath(gite.slug)} aria-current={selected.id === gite.id ? 'page' : undefined}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-full border transition-colors ${selected.id === gite.id ? 'bg-[#c4a574] border-[#c4a574] text-[#1a252f] font-semibold' : 'bg-[#2d3843] border-[#c4a574]/40 text-white hover:bg-[#c4a574]/20'}`}>
              <Home size={17} />{gite.name}
            </Link>
          ))}
        </nav>
        <h2 className="sr-only">Disponibilités de {selected.name}</h2>
        <GiteBookingCalendar key={selected.id} gite={selected.id} projectId={projectId} publicAnonKey={publicAnonKey} />
        <Toaster position="top-center" richColors />
      </div>
    </main>
  );
}
