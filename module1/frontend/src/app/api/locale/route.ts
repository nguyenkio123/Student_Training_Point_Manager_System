import { cookies } from 'next/headers';
import { z } from 'zod';
import { LOCALES, LOCALE_COOKIE_NAME } from '@/i18n/config';
import { handleApiError, ok } from '@/lib/api/response';

const localeSchema = z.object({
  locale: z.enum(LOCALES),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { locale } = localeSchema.parse(body);

    const cookieStore = await cookies();
    cookieStore.set(LOCALE_COOKIE_NAME, locale, {
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 365,
    });

    return ok({ locale });
  } catch (err) {
    return handleApiError(err);
  }
}
