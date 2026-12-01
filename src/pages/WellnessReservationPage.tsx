import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Toaster } from 'sonner';
import { WellnessBookingCalendar } from '../components/booking/WellnessBookingCalendar';

export function WellnessReservationPage() {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <main className="min-h-screen bg-gradient-to-b from-[#3a4a5a] via-[#2d3843] to-[#3a4a5a] pt-28 pb-24 text-white">
      <Helmet>
        <title>Réserver le bain nordique et le sauna | Les Gîtes du Soulor</title>
        <meta name="robots" content="noindex,follow" />
      </Helmet>
      <div className="container mx-auto px-4 max-w-6xl">
        <Link to="/bien-etre" className="inline-flex items-center gap-2 text-[#c4a574] hover:text-white transition-colors mb-8">
          <ArrowLeft size={18} /> Retour au bien-être
        </Link>
      </div>
      <div className="dark soulor-booking-dark"><WellnessBookingCalendar /></div>
      <Toaster position="top-center" richColors />
    </main>
  );
}
