import { redirect } from 'next/navigation';

export default function WeekRedirectPage() {
  redirect('/dashboard/wrapped?tab=semana');
}
