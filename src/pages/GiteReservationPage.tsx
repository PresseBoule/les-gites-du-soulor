import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Home } from 'lucide-react';
import { Toaster } from 'sonner';
import { GiteBookingCalendar } from '../components/booking/GiteBookingCalendar';
import { BookingAdminAccess } from '../components/booking/BookingAdminAccess';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { GITE_ROUTES, giteReservationPath } from '../lib/booking/giteRoutes.mjs';
import { useAdmin } from '../contexts/AdminContext';
import { CmsText } from '../components/admin/CmsFields';

export function GiteReservationPage() {
  const { content } = useAdmin();
  const { slug } = useParams<{ slug?: string }>();
  const selected = GITE_ROUTES.find(gite => gite.slug === slug) ?? GITE_ROUTES[0];

  useEffect(() => { window.scrollTo(0, 0); }, [slug]);

  if (slug && !GITE_ROUTES.some(gite => gite.slug === slug)) return <Navigate to="/reservation/gites" replace />;

  return (
    <main style={{ '--booking-background': content.calendarTheme?.background || '#2d3843', '--booking-surface': content.calendarTheme?.surface || '#3a4a5a', '--booking-accent': content.calendarTheme?.accent || '#c4a574' } as React.CSSProperties} className="min-h-screen bg-gradient-to-b from-[var(--booking-surface)] via-[var(--booking-background)] to-[var(--booking-surface)] pt-32 pb-24 max-md:pt-20 max-md:pb-12 text-white">
      <Helmet>
        <title>Réserver un gîte | Les Gîtes du Soulor</title>
        <meta name="robots" content="noindex,follow" />
      </Helmet>
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-8 max-md:mb-3">
          <Link to={slug ? `/gites/${slug}` : '/gites'} className="inline-flex items-center gap-2 text-[var(--booking-accent)] hover:text-white transition-colors">
            <ArrowLeft size={18} /> Retour aux gîtes
          </Link>
          <BookingAdminAccess />
        </div>
        <header className="text-center mb-10 max-md:mb-4">
          <CalendarDays className="mx-auto mb-4 text-[var(--booking-accent)] max-md:hidden" size={40} />
          <h1 className="text-4xl max-md:text-3xl md:text-5xl text-white mb-4 max-md:mb-2" style={{ fontFamily: 'serif' }}><CmsText id="booking-gites-title">Réserver un gîte</CmsText></h1>
          <p className="text-white/70 max-md:text-sm"><CmsText id="booking-gites-intro">Choisissez votre gîte et consultez ses disponibilités.</CmsText></p>
        </header>
        <nav aria-label="Choisir un gîte" className="flex justify-center gap-3 mb-8 flex-wrap max-md:grid max-md:grid-cols-2 max-md:gap-2 max-md:mb-4">
          {GITE_ROUTES.map(gite => (
            <Link key={gite.id} to={giteReservationPath(gite.slug)} aria-current={selected.id === gite.id ? 'page' : undefined}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-full border transition-colors max-md:min-h-11 max-md:justify-center max-md:gap-1.5 max-md:px-2 max-md:py-1 max-md:text-sm max-md:text-center ${selected.id === gite.id ? 'bg-[var(--booking-accent)] border-[var(--booking-accent)] text-[var(--booking-background)] font-semibold' : 'bg-[var(--booking-background)] border-[var(--booking-accent)]/40 text-white hover:bg-[var(--booking-accent)]/20'}`}>
              <Home size={17} className="shrink-0" aria-hidden="true" />{gite.name}
            </Link>
          ))}
        </nav>
        <h2 className="sr-only">Disponibilités de {selected.name}</h2>
        <GiteBookingCalendar key={selected.id} gite={selected.id} projectId={projectId} publicAnonKey={publicAnonKey} bookingRules={content.bookingRules} />
        <Toaster position="top-center" richColors />
      </div>
    </main>
  );
}
