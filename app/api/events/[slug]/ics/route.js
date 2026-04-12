import { NextResponse } from 'next/server';
import Event from '@/lib/models/Event';
import { connectToDatabase } from '@/lib/db';

export async function GET(request, { params }) {
  try {
    await connectToDatabase();
    const event = await Event.findOne({ slug: params.slug });
    
    if (!event) {
      return new NextResponse('Event not found', { status: 404 });
    }
    
    const startDate = new Date(event.startAt);
    const endDate = event.endAt ? new Date(event.endAt) : new Date(startDate.getTime() + 3600000);
    
    // Formát data pro ICS: YYYYMMDDTHHMMSSZ
    const formatICSDate = (date) => {
      return date.toISOString().replace(/-|:|\.\d+/g, '');
    };
    
    // Escapování speciálních znaků pro ICS
    const escapeICS = (text) => {
      if (!text) return '';
      return text.replace(/\\/g, '\\\\')
                 .replace(/;/g, '\\;')
                 .replace(/,/g, '\\,')
                 .replace(/\n/g, '\\n');
    };
    
    // ICS obsah
    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Akce Vysočina//CS
CALSCALE:GREGORIAN
METHOD:PUBLISH
BEGIN:VEVENT
UID:${event.id}@akcevysocina.cz
DTSTAMP:${formatICSDate(new Date())}
DTSTART:${formatICSDate(startDate)}
DTEND:${formatICSDate(endDate)}
SUMMARY:${escapeICS(event.title)}
DESCRIPTION:${escapeICS(event.description || '')}
LOCATION:${escapeICS(event.venueName || '')}${event.address ? escapeICS(', ' + event.address) : ''}
URL:${process.env.NEXT_PUBLIC_BASE_URL || ''}/akce/${event.slug}
STATUS:CONFIRMED
SEQUENCE:0
END:VEVENT
END:VCALENDAR`;

    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${event.slug}.ics"`
      }
    });
    
  } catch (error) {
    console.error('ICS generation error:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
