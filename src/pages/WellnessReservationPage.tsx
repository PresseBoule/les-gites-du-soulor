import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Toaster } from 'sonner';
import { WellnessBookingCalendar } from '../components/booking/WellnessBookingCalendar';
import { BookingAdminAccess } from '../components/booking/BookingAdminAccess';
import { useAdmin } from '../contexts/AdminContext';

export function WellnessReservationPage() {
  const { content } = useAdmin();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <main style={{ '--booking-background': content.calendarTheme?.background || '#2d3843', '--booking-surface': content.calendarTheme?.surface || '#3a4a5a', '--booking-accent': content.calendarTheme?.accent || '#c4a574' } as React.CSSProperties} className="min-h-screen bg-gradient-to-b from-[var(--booking-surface)] via-[var(--booking-background)] to-[var(--booking-surface)] pt-28 pb-24 text-white">
      <Helmet>
        <title>Réserver le bain nordique et le sauna | Les Gîtes du Soulor</title>
        <meta name="robots" content="noindex,follow" />
      </Helmet>
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-8">
          <Link to="/bien-etre" className="inline-flex items-center gap-2 text-[var(--booking-accent)] hover:text-white transition-colors">
            <ArrowLeft size={18} /> Retour au bien-être
          </Link>
          <BookingAdminAccess />
        </div>
      </div>
      <div className="dark soulor-booking-dark"><WellnessBookingCalendar /></div>
      <Toaster position="top-center" richColors />
    </main>
  );
}
